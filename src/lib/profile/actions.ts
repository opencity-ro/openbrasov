"use server";

import { revalidatePath } from "next/cache";

import { nameError, normalizeName } from "@/lib/forms/messages";
import { t } from "@/lib/messages";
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

  const { error } = await supabase
    .from("profiles")
    .update({ display_name: name, updated_at: new Date().toISOString() })
    .eq("id", user.id);

  if (error) return { status: "error", message: t.profilePage.saveFailed };

  revalidatePath("/profil");
  return { status: "saved", name };
}
