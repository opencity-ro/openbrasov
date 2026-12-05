"use client";

import { ArrowRight, Loader2 } from "lucide-react";
import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";

import { PROFILE_UPDATED_EVENT } from "@/lib/profile/events";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { nameError, normalizeName } from "@/lib/forms/name";
import { useField } from "@/lib/forms/use-field";
import { t } from "@/lib/messages";
import { completeWelcome, type WelcomeState } from "@/lib/profile/actions";
import { DISPLAY_NAME_MAX, maskDisplayName } from "@/lib/profile/mask";

/** Ce știm la deschidere: numele propus și de unde vine contul. */
export type Pending = { name: string; fromGoogle: boolean };

const initialState: WelcomeState = { status: "idle" };

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="xl" className="w-full sm:w-auto sm:self-start" disabled={pending}>
      {t.welcome[pending ? "submitting" : "submit"]}
      {pending ? (
        <Loader2 className="animate-spin" aria-hidden="true" />
      ) : (
        <ArrowRight aria-hidden="true" />
      )}
    </Button>
  );
}

/** Formularul ferestrei de bun venit; se încarcă doar când fereastra chiar apare. */
export function WelcomeForm({ pending, onDone }: { pending: Pending; onDone: () => void }) {
  const [state, formAction] = useActionState(completeWelcome, initialState);
  const name = useField(nameError, pending.name);
  const inputRef = useRef<HTMLInputElement>(null);

  const { setServerError } = name;
  useEffect(() => {
    if (state.status === "error" && state.message) setServerError(state.message);
    if (state.status === "done" && state.name) {
      window.dispatchEvent(
        new CustomEvent(PROFILE_UPDATED_EVENT, { detail: { name: state.name } }),
      );
      onDone();
    }
  }, [state, setServerError, onDone]);

  const preview = maskDisplayName(normalizeName(name.value));

  return (
    <Dialog open>
      <DialogContent
        showCloseButton={false}
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          inputRef.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{t.welcome.title}</DialogTitle>
          <DialogDescription>
            {pending.fromGoogle ? t.welcome.bodyGoogle : t.welcome.bodyEmail}
          </DialogDescription>
        </DialogHeader>

        <form
          action={formAction}
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            if (!name.reveal()) {
              event.preventDefault();
              inputRef.current?.focus();
            }
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="welcome-name">{t.welcome.nameLabel}</Label>
            <Input
              ref={inputRef}
              id="welcome-name"
              name="displayName"
              value={name.value}
              onChange={(event) => name.setValue(event.target.value)}
              onBlur={name.onBlur}
              maxLength={DISPLAY_NAME_MAX}
              autoComplete="name"
              placeholder={t.welcome.namePlaceholder}
              aria-invalid={name.error ? true : undefined}
              aria-describedby={
                name.error ? "welcome-name-error welcome-preview" : "welcome-preview"
              }
              className="h-11"
            />
            {name.error && (
              <p id="welcome-name-error" role="alert" className="text-destructive text-sm">
                {name.error}
              </p>
            )}
          </div>

          <p id="welcome-preview" aria-live="polite" className="text-muted-foreground text-sm">
            {t.welcome.previewLabel}{" "}
            <span className="bg-muted text-foreground rounded-md px-2 py-0.5 font-mono text-[0.8125rem] font-semibold">
              {preview ?? "—"}
            </span>
          </p>

          <SubmitButton />
        </form>
      </DialogContent>
    </Dialog>
  );
}
