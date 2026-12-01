"use client";

import { Check, Loader2, Pencil } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { nameError, normalizeName } from "@/lib/forms/name";
import { useField } from "@/lib/forms/use-field";
import { t } from "@/lib/messages";
import { updateDisplayName, type DisplayNameState } from "@/lib/profile/actions";
import { PROFILE_UPDATED_EVENT } from "@/lib/profile/events";
import { DISPLAY_NAME_MAX, maskDisplayName } from "@/lib/profile/mask";

const initialState: DisplayNameState = { status: "idle" };

/** Câmpul și butoanele stau pe un rând, cât să încapă un nume lung, nu toată lățimea. */
const ROW = "flex max-w-xl gap-2";

function Preview({ name }: { name: string }) {
  return (
    <p id="displayName-preview" aria-live="polite" className="text-muted-foreground text-sm">
      {t.profilePage.previewLabel}{" "}
      <span className="bg-muted text-foreground rounded-md px-2 py-0.5 font-mono text-[0.8125rem] font-semibold">
        {maskDisplayName(normalizeName(name)) ?? "—"}
      </span>
    </p>
  );
}

/**
 * Numele afișat. Implicit se vede doar numele, cu „Schimbă" alături; editarea
 * se deschide la cerere și se închide la „Anulează", fără nicio urmă.
 */
export function DisplayNameForm({ current }: { current: string }) {
  const [saved, setSaved] = useState(current);
  const [editing, setEditing] = useState(false);
  const changeRef = useRef<HTMLButtonElement>(null);

  // La ieșirea din editare, atenția se întoarce pe „Schimbă", nu se pierde în pagină.
  const close = () => {
    setEditing(false);
    requestAnimationFrame(() => changeRef.current?.focus());
  };

  if (editing) {
    return (
      <NameEditor
        saved={saved}
        onCancel={close}
        onSaved={(name) => {
          setSaved(name);
          close();
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="displayName">{t.profilePage.nameLabel}</Label>
        <div className={ROW}>
          <Input
            id="displayName"
            value={saved}
            readOnly
            aria-describedby="displayName-preview"
            className="bg-muted/40 h-11 min-w-0 flex-1 cursor-default"
          />
          <Button
            ref={changeRef}
            type="button"
            variant="outline"
            size="xl"
            className="text-sm"
            onClick={() => setEditing(true)}
          >
            <Pencil aria-hidden="true" />
            {t.profilePage.change}
          </Button>
        </div>
      </div>
      <Preview name={saved} />
    </div>
  );
}

function SaveButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      size="xl"
      className="flex-1 text-sm sm:flex-none"
      disabled={pending || disabled}
    >
      {pending ? (
        <Loader2 className="animate-spin" aria-hidden="true" />
      ) : (
        <Check aria-hidden="true" />
      )}
      {pending ? t.profilePage.saving : t.profilePage.save}
    </Button>
  );
}

function NameEditor({
  saved,
  onCancel,
  onSaved,
}: {
  saved: string;
  onCancel: () => void;
  onSaved: (name: string) => void;
}) {
  const [state, formAction, pending] = useActionState(updateDisplayName, initialState);
  const name = useField(nameError, saved);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.select();
  }, []);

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
    onSaved(state.name);
  }, [state, onSaved]);

  const problem = nameError(name.value);
  const unchanged = normalizeName(name.value) === saved;
  // Un nume interzis sau un semn nepermis nu se mai repară tastând: se arată pe loc.
  // „Prea scurt" așteaptă ieșirea din câmp, ca omul să apuce să scrie.
  const final = problem === t.forms.name.notAllowed || problem === t.forms.name.invalidChars;
  const error = name.error ?? (final && !unchanged ? problem : null);

  return (
    <form
      action={formAction}
      noValidate
      className="flex flex-col gap-4"
      onKeyDown={(event) => {
        if (event.key === "Escape" && !pending) onCancel();
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="displayName">{t.profilePage.nameLabel}</Label>
        <div className={`${ROW} flex-col sm:flex-row`}>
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
            aria-describedby={
              error ? "displayName-error displayName-preview" : "displayName-preview"
            }
            className="h-11 min-w-0 flex-1"
          />
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="xl"
              className="flex-1 text-sm sm:flex-none"
              disabled={pending}
              onClick={onCancel}
            >
              {t.profilePage.cancel}
            </Button>
            <SaveButton disabled={unchanged || problem !== null} />
          </div>
        </div>
        {error && (
          <p id="displayName-error" role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
      </div>
      <Preview name={name.value} />
    </form>
  );
}
