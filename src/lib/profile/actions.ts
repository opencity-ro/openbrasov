"use server";

import { revalidatePath } from "next/cache";

import { deleteConfirmError } from "@/lib/forms/messages";
import { nameError, normalizeName } from "@/lib/forms/name";
import { t } from "@/lib/messages";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type DisplayNameState = {
  status: "idle" | "saved" | "error";
  message?: string;
  name?: string;
};

/**
 * Schimbă numele afișat al omului conectat. Cine e „omul conectat" se află din
 * sesiunea de pe server, nu din formular, iar regulile bazei de date lasă pe
 * fiecare să-și scrie doar propriul profil. Numele trece prin aceleași
 * verificări ca în browser, deci mesajele coincid.
 */
export async function updateDisplayName(
  _previous: DisplayNameState,
  formData: FormData,
): Promise<DisplayNameState> {
  const raw = String(formData.get("displayName") ?? "");
  const problem = nameError(raw);
  if (problem) return { status: "error", message: problem };
  const name = normalizeName(raw);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: t.profilePage.signedOut };

  // Profilul se scrie doar de aici, după verificări: browserul nu are drept de scriere pe tabel.
  const { error } = await createAdminClient()
    .from("profiles")
    .update({ display_name: name })
    .eq("id", user.id);

  if (error) return { status: "error", message: t.profilePage.saveFailed };

  revalidatePath("/profil");
  return { status: "saved", name };
}

export type WelcomeState = { status: "idle" | "done" | "error"; message?: string; name?: string };

/**
 * Fereastra de bun venit: confirmă numele afișat și marchează profilul ca
 * gata, ca fereastra să nu mai apară. Aceleași verificări ca în browser.
 */
export async function completeWelcome(
  _previous: WelcomeState,
  formData: FormData,
): Promise<WelcomeState> {
  const raw = String(formData.get("displayName") ?? "");
  const problem = nameError(raw);
  if (problem) return { status: "error", message: problem };
  const name = normalizeName(raw);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: t.profilePage.signedOut };

  const { error } = await createAdminClient()
    .from("profiles")
    .update({ display_name: name, onboarded_at: new Date().toISOString() })
    .eq("id", user.id);

  if (error) return { status: "error", message: t.profilePage.saveFailed };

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
