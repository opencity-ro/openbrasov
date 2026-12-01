"use client";

import { Check, Loader2 } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { nameError, normalizeName } from "@/lib/forms/messages";
import { useField } from "@/lib/forms/use-field";
import { t } from "@/lib/messages";
import { updateDisplayName, type DisplayNameState } from "@/lib/profile/actions";
import { DISPLAY_NAME_MAX, maskDisplayName } from "@/lib/profile/mask";

/** Antetul ascultă evenimentul ca să schimbe numele din meniu fără reîncărcare. */
export const PROFILE_UPDATED_EVENT = "openbrasov:profile-updated";

const initialState: DisplayNameState = { status: "idle" };

function SaveButton({ unchanged }: { unchanged: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" disabled={pending || unchanged}>
      {pending ? (
        <Loader2 className="animate-spin" aria-hidden="true" />
      ) : (
        <Check aria-hidden="true" />
      )}
      {pending ? t.profilePage.saving : t.profilePage.save}
    </Button>
  );
}

/**
 * Numele afișat, cu previzualizarea publică alături: la fiecare literă vezi exact
 * cum apari pe hartă, cu aceeași mască pe care o aplică baza de date.
 */
export function DisplayNameForm({ current }: { current: string }) {
  const [state, formAction] = useActionState(updateDisplayName, initialState);
  const name = useField(nameError, current);
  const [saved, setSaved] = useState(current);
  const inputRef = useRef<HTMLInputElement>(null);

  // Eroarea de la server se arată sub câmp, ca orice altă eroare a lui.
  const { setServerError } = name;
  useEffect(() => {
    if (state.status === "error" && state.message) setServerError(state.message);
  }, [state, setServerError]);

  useEffect(() => {
    if (state.status !== "saved" || !state.name) return;
    // Confirmarea și antetul se aliniază după răspunsul serverului, nu înainte.
    toast.success(t.profilePage.saved);
    window.dispatchEvent(new CustomEvent(PROFILE_UPDATED_EVENT, { detail: { name: state.name } }));
  }, [state]);

  const savedName = state.status === "saved" && state.name ? state.name : saved;
  if (savedName !== saved) setSaved(savedName);

  const preview = maskDisplayName(normalizeName(name.value));
  const error = name.error;

  return (
    <form
      action={formAction}
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(event) => {
        if (!name.reveal()) {
          event.preventDefault();
          inputRef.current?.focus();
        }
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="displayName">{t.profilePage.nameLabel}</Label>
        <Input
          ref={inputRef}
          id="displayName"
          name="displayName"
          value={name.value}
          onChange={(event) => name.setValue(event.target.value)}
          onBlur={name.onBlur}
          maxLength={DISPLAY_NAME_MAX}
          autoComplete="nickname"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "displayName-error displayName-preview" : "displayName-preview"}
          className="h-11"
        />
        {error && (
          <p id="displayName-error" role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
      </div>

      <p id="displayName-preview" aria-live="polite" className="text-muted-foreground text-sm">
        {t.profilePage.previewLabel}{" "}
        <span className="bg-muted text-foreground rounded-md px-2 py-0.5 font-mono text-[0.8125rem] font-semibold">
          {preview ?? "—"}
        </span>
      </p>

      <div>
        <SaveButton unchanged={normalizeName(name.value) === savedName} />
      </div>
    </form>
  );
}
