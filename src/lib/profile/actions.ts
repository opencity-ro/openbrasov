"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { t } from "@/lib/messages";
import { DISPLAY_NAME_MAX, DISPLAY_NAME_MIN } from "@/lib/profile/mask";
import { createClient } from "@/lib/supabase/server";

export type DisplayNameState = {
  status: "idle" | "saved" | "error";
  message?: string;
  name?: string;
};

const nameSchema = z
  .string()
  .transform((value) => value.trim().replace(/\s+/g, " "))
  .pipe(
    z
      .string()
      .min(DISPLAY_NAME_MIN, t.profilePage.nameTooShort)
      .max(DISPLAY_NAME_MAX, t.profilePage.nameTooLong),
  );

/**
 * Schimbă numele afișat al omului conectat. Cine e „omul conectat" se află din
 * sesiunea de pe server, nu din formular, iar regulile bazei de date lasă pe
 * fiecare să-și scrie doar propriul profil.
 */
export async function updateDisplayName(
  _previous: DisplayNameState,
  formData: FormData,
): Promise<DisplayNameState> {
  const parsed = nameSchema.safeParse(String(formData.get("displayName") ?? ""));
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: t.profilePage.signedOut };

  const { error } = await supabase
    .from("profiles")
    .update({ display_name: parsed.data, updated_at: new Date().toISOString() })
    .eq("id", user.id);

  if (error) return { status: "error", message: t.profilePage.saveFailed };

  revalidatePath("/profil");
  return { status: "saved", name: parsed.data };
}
