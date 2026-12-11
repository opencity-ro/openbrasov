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
import { fullNameError, NAME_PART_MAX, namePartError, normalizeName } from "@/lib/forms/name";
import { useField } from "@/lib/forms/use-field";
import { t } from "@/lib/messages";
import { completeWelcome, type WelcomeState } from "@/lib/profile/actions";
import { maskDisplayName } from "@/lib/profile/mask";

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
  // Numele de la Google vine întreg: primul cuvânt e prenumele, restul numele.
  const [suggestedFirst = "", ...suggestedLast] = normalizeName(pending.name).split(" ");
  const first = useField((value) => namePartError(value, "first"), suggestedFirst);
  const last = useField(
    (value) => namePartError(value, "last") ?? fullNameError(first.value, value),
    suggestedLast.join(" "),
  );
  const firstRef = useRef<HTMLInputElement>(null);
  const lastRef = useRef<HTMLInputElement>(null);

  const { setServerError: setFirstError } = first;
  const { setServerError: setLastError } = last;
  useEffect(() => {
    if (state.status === "error" && state.message) {
      (state.field === "last" ? setLastError : setFirstError)(state.message);
    }
    if (state.status === "done" && state.name) {
      window.dispatchEvent(
        new CustomEvent(PROFILE_UPDATED_EVENT, { detail: { name: state.name } }),
      );
      onDone();
    }
  }, [state, setFirstError, setLastError, onDone]);

  const preview = maskDisplayName(normalizeName(`${first.value} ${last.value}`));

  const field = (
    key: "first" | "last",
    value: ReturnType<typeof useField>,
    ref: typeof firstRef,
    autoComplete: string,
  ) => (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <Label htmlFor={`welcome-${key}`}>{t.welcome[`${key}Label`]}</Label>
      <Input
        ref={ref}
        id={`welcome-${key}`}
        name={key}
        value={value.value}
        onChange={(event) => value.setValue(event.target.value)}
        onBlur={value.onBlur}
        maxLength={NAME_PART_MAX}
        autoComplete={autoComplete}
        placeholder={t.welcome[`${key}Placeholder`]}
        aria-invalid={value.error ? true : undefined}
        aria-describedby={value.error ? `welcome-${key}-error welcome-preview` : "welcome-preview"}
        className="h-11"
      />
      {value.error && (
        <p id={`welcome-${key}-error`} role="alert" className="text-destructive text-sm">
          {value.error}
        </p>
      )}
    </div>
  );

  return (
    <Dialog open>
      <DialogContent
        showCloseButton={false}
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          firstRef.current?.focus();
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
            const firstOk = first.reveal();
            const lastOk = last.reveal();
            if (!firstOk || !lastOk) {
              event.preventDefault();
              (firstOk ? lastRef : firstRef).current?.focus();
            }
          }}
        >
          <div className="flex flex-col gap-4 sm:flex-row">
            {field("first", first, firstRef, "given-name")}
            {field("last", last, lastRef, "family-name")}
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
