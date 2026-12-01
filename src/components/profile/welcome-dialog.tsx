"use client";

import { ArrowRight, Loader2 } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

import { PROFILE_UPDATED_EVENT } from "@/components/profile/display-name-form";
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
import { nameError, normalizeName } from "@/lib/forms/messages";
import { useField } from "@/lib/forms/use-field";
import { t } from "@/lib/messages";
import { completeWelcome, type WelcomeState } from "@/lib/profile/actions";
import { DISPLAY_NAME_MAX, maskDisplayName } from "@/lib/profile/mask";
import { createClient } from "@/lib/supabase/client";

/** Ce știm la deschidere: numele propus și de unde vine contul. */
type Pending = { name: string; fromGoogle: boolean };

const initialState: WelcomeState = { status: "idle" };

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="xl" className="w-full" disabled={pending}>
      {t.welcome[pending ? "submitting" : "submit"]}
      {pending ? (
        <Loader2 className="animate-spin" aria-hidden="true" />
      ) : (
        <ArrowRight aria-hidden="true" />
      )}
    </Button>
  );
}

/**
 * Fereastra de bun venit, la prima intrare în cont: omul își confirmă numele
 * afișat. Cine vine cu Google are numele precompletat și doar îl confirmă; cine
 * vine cu codul sau linkul din email trebuie să-l scrie. Fereastra nu se poate
 * închide fără nume: e singurul lucru pe care îl cerem, iar fără el profilul
 * ar purta partea dinainte de „@" din adresa de email.
 *
 * Stă în layout și se uită singură, în browser, dacă e cazul să apară; paginile
 * rămân statice.
 */
export function WelcomeDialog() {
  const [pending, setPending] = useState<Pending | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let checkedFor: string | null = null;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      if (!user) {
        checkedFor = null;
        setPending(null);
        return;
      }
      if (checkedFor === user.id) return;
      checkedFor = user.id;

      void supabase
        .from("profiles")
        .select("display_name, onboarded_at")
        .eq("id", user.id)
        .single()
        .then(({ data }) => {
          if (!data || data.onboarded_at || checkedFor !== user.id) return;
          const fromGoogle = user.app_metadata?.provider === "google";
          // Fără Google, numele salvat automat e partea din adresa de email: nu-l propunem.
          setPending({ name: fromGoogle ? (data.display_name ?? "") : "", fromGoogle });
        });
    });

    return () => subscription.unsubscribe();
  }, []);

  if (!pending) return null;
  return <WelcomeForm key={pending.name} pending={pending} onDone={() => setPending(null)} />;
}

function WelcomeForm({ pending, onDone }: { pending: Pending; onDone: () => void }) {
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
