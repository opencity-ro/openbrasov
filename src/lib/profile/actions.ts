"use server";

import { revalidatePath } from "next/cache";

import { deleteConfirmError } from "@/lib/forms/messages";
import { fullNameError, namePartError, normalizeName } from "@/lib/forms/name";
import { t } from "@/lib/messages";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type WelcomeState = {
  status: "idle" | "done" | "error";
  /** Câmpul la care se referă eroarea, ca formularul s-o arate sub el. */
  field?: "first" | "last";
  message?: string;
  name?: string;
};

/**
 * Fereastra de bun venit: prenumele și numele reale devin numele afișat, iar
 * profilul se marchează ca gata, ca fereastra să nu mai apară. Aceleași
 * verificări ca în browser. Merge o singură dată: după aceea numele se schimbă
 * doar la cerere, pe email, ca sesizările unui om să rămână semnate la fel.
 * Cine e „omul conectat" se află din sesiunea de pe server, nu din formular.
 */
export async function completeWelcome(
  _previous: WelcomeState,
  formData: FormData,
): Promise<WelcomeState> {
  const first = normalizeName(String(formData.get("first") ?? ""));
  const last = normalizeName(String(formData.get("last") ?? ""));
  const firstProblem = namePartError(first, "first");
  if (firstProblem) return { status: "error", field: "first", message: firstProblem };
  const lastProblem = namePartError(last, "last") ?? fullNameError(first, last);
  if (lastProblem) return { status: "error", field: "last", message: lastProblem };
  const name = `${first} ${last}`;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", field: "first", message: t.profilePage.signedOut };

  // Profilul se scrie doar de aici: browserul nu are drept de scriere pe tabel.
  // Doar un profil încă nebifat: un nume deja ales nu se rescrie pe drumul ăsta.
  const { data, error } = await createAdminClient()
    .from("profiles")
    .update({ display_name: name, onboarded_at: new Date().toISOString() })
    .eq("id", user.id)
    .is("onboarded_at", null)
    .select("id");

  if (error || !data?.length) {
    return { status: "error", field: "first", message: t.profilePage.saveFailed };
  }

  revalidatePath("/profil");
  return { status: "done", name };
}

export type DeleteAccountState = { status: "idle" | "deleted" | "error"; message?: string };

/**
 * Șterge definitiv contul omului conectat. Omul e luat din sesiune, iar
 * confirmarea (adresa contului, scrisă de mână) se verifică din nou aici.
 *
 * Ștergerea din `auth.users` ia cu ea profilul (cheie cu `on delete cascade`).
 * Codurile de conectare țin doar adresa, nu contul, deci le ștergem separat.
 */
export async function deleteAccount(
  _previous: DeleteAccountState,
  formData: FormData,
): Promise<DeleteAccountState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { status: "error", message: t.profilePage.signedOut };

  const problem = deleteConfirmError(String(formData.get("confirm") ?? ""), user.email);
  if (problem) return { status: "error", message: problem };

  const admin = createAdminClient();
  // Adresa din coduri păstrează literele mari scrise de om; `ilike` le prinde pe toate.
  const pattern = user.email.replace(/[\\%_]/g, "\\$&");
  const codes = await admin.from("login_codes").delete().ilike("email", pattern);
  const removed = await admin.auth.admin.deleteUser(user.id);
  if (codes.error || removed.error) {
    console.error("Contul nu a putut fi șters:", codes.error ?? removed.error);
    return { status: "error", message: t.profilePage.deleteFailed };
  }

  // Contul nu mai există; scoatem și cookie-urile sesiunii, ca să nu mai fie trimise.
  await supabase.auth.signOut({ scope: "local" });
  return { status: "deleted" };
}

export type GoogleState = { status: "idle" | "done" | "error"; message?: string };

/**
 * Deconectează contul Google de la contul omului conectat. Intrarea cu cod sau
 * link pe email rămâne, iar o nouă conectare cu Google pe aceeași adresă leagă
 * din nou același cont (vezi `unlink_google_identity`).
 */
export async function disconnectGoogle(): Promise<GoogleState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: t.profilePage.signedOut };

  const { error } = await createAdminClient().rpc("unlink_google_identity", { target: user.id });
  if (error) {
    console.error("Contul Google nu a putut fi deconectat:", error);
    return { status: "error", message: t.profilePage.googleFailed };
  }

  revalidatePath("/profil");
  return { status: "done" };
}
