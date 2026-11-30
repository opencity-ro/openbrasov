"use client";

import { ArrowLeft, Loader2, LogIn, Mail } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

import { GoogleIcon } from "@/components/icons/google";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  sendMagicLink,
  signInWithGoogle,
  verifyEmailCode,
  type AuthState,
} from "@/lib/auth/actions";
import { CODE_LENGTH, normalizeCode } from "@/lib/forms/code";
import { suggestEmail } from "@/lib/forms/email";
import { codeError, emailError } from "@/lib/forms/messages";
import { useField } from "@/lib/forms/use-field";
import { t } from "@/lib/messages";

/** Cât trebuie să treacă până la un cod nou; Supabase refuză oricum cererile mai dese. */
const RESEND_AFTER_S = 60;

/** Erorile cu care ne întoarce fluxul de autentificare, după codul din adresă. */
const ERRORS: Record<string, string> = {
  link: t.auth.errorLink,
  google: t.auth.errorGoogle,
};

const initialState: AuthState = { status: "idle" };

function PendingButton({
  idle,
  busy,
  icon,
  disabled,
}: {
  idle: string;
  busy: string;
  icon: React.ReactNode;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="xl" className="w-full" disabled={pending || disabled}>
      {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : icon}
      {pending ? busy : idle}
    </Button>
  );
}

/** Mesajul de sub un câmp. Îl leagă de câmp prin `id`, ca cititoarele de ecran să-l citească. */
function FieldError({ id, message }: { id: string; message: string | null }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-destructive text-sm">
      {message}
    </p>
  );
}

export function SignInForm() {
  const [sendState, sendAction] = useActionState(sendMagicLink, initialState);
  const [verifyState, verifyAction] = useActionState(verifyEmailCode, initialState);
  // „Folosește altă adresă" ne întoarce la email fără să uităm ce s-a trimis.
  const [editingFor, setEditingFor] = useState<number | null>(null);

  const code = useSearchParams().get("eroare");
  // Un obiect, nu doar textul: aceeași eroare primită de două ori trebuie arătată de două ori.
  const linkError = useMemo(() => {
    const message = code ? ERRORS[code] : undefined;
    return message ? { message } : null;
  }, [code]);

  // `sentAt` vine mereu împreună cu starea „trimis"; fără el nu avem ce cod aștepta.
  const sent =
    sendState.status === "sent" &&
    sendState.sentAt !== undefined &&
    editingFor !== sendState.sentAt;
  if (sent && sendState.sentAt !== undefined) {
    return (
      <CodeStep
        key={sendState.sentAt}
        email={sendState.email ?? ""}
        sentAt={sendState.sentAt}
        verifyState={verifyState}
        verifyAction={verifyAction}
        resendAction={sendAction}
        onChangeEmail={() => setEditingFor(sendState.sentAt ?? null)}
      />
    );
  }

  return (
    <EmailStep
      initialEmail={sendState.email ?? ""}
      serverError={sendState.status === "error" ? sendState : linkError}
      action={sendAction}
    />
  );
}

function EmailStep({
  initialEmail,
  serverError,
  action,
}: {
  initialEmail: string;
  serverError: { message?: string } | null;
  action: (formData: FormData) => void;
}) {
  const email = useField(emailError, initialEmail);
  const inputRef = useRef<HTMLInputElement>(null);

  // O eroare de la server (limită, trimitere eșuată) se arată sub câmp, o singură dată.
  const { setServerError } = email;
  useEffect(() => {
    if (serverError?.message) setServerError(serverError.message);
  }, [serverError, setServerError]);

  const suggestion = email.valid ? suggestEmail(email.value) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-bold">{t.auth.title}</h1>
        <p className="text-muted-foreground leading-relaxed">{t.auth.subtitle}</p>
      </div>

      <form
        action={action}
        noValidate
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          if (!email.reveal()) {
            event.preventDefault();
            inputRef.current?.focus();
          }
        }}
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">{t.auth.emailLabel}</Label>
          <Input
            ref={inputRef}
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            spellCheck={false}
            autoCapitalize="none"
            value={email.value}
            onChange={(event) => email.setValue(event.target.value)}
            onBlur={email.onBlur}
            placeholder={t.auth.emailPlaceholder}
            aria-invalid={email.error ? true : undefined}
            aria-describedby={email.error ? "email-error" : suggestion ? "email-hint" : undefined}
            className="h-11"
          />
          <FieldError id="email-error" message={email.error} />
          {!email.error && suggestion && (
            <p id="email-hint" className="text-muted-foreground text-sm">
              {t.forms.email.suggestion}{" "}
              <button
                type="button"
                onClick={() => email.setValue(suggestion)}
                className="text-foreground focus-visible:ring-ring/50 rounded-sm font-semibold underline underline-offset-4 focus-visible:ring-3 focus-visible:outline-none"
              >
                {suggestion}
              </button>
              ?
            </p>
          )}
        </div>
        <PendingButton
          idle={t.auth.submit}
          busy={t.auth.submitting}
          icon={<Mail aria-hidden="true" />}
        />
      </form>

      <div className="flex items-center gap-3">
        <span className="bg-border h-px flex-1" />
        <span className="text-muted-foreground text-xs uppercase">{t.auth.or}</span>
        <span className="bg-border h-px flex-1" />
      </div>

      <form action={signInWithGoogle}>
        <Button type="submit" variant="outline" size="xl" className="w-full">
          <GoogleIcon />
          {t.auth.google}
        </Button>
      </form>

      <p className="text-muted-foreground text-sm leading-relaxed">{t.auth.guestNote}</p>
    </div>
  );
}

function CodeStep({
  email,
  sentAt,
  verifyState,
  verifyAction,
  resendAction,
  onChangeEmail,
}: {
  email: string;
  sentAt: number;
  verifyState: AuthState;
  verifyAction: (formData: FormData) => void;
  resendAction: (formData: FormData) => void;
  onChangeEmail: () => void;
}) {
  const code = useField(codeError);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Eroarea de la server (cod greșit sau expirat) apare sub câmp; codul se golește
  // și atenția revine în câmp, ca omul să-l poată scrie din nou pe loc.
  const { setServerError, setValue } = code;
  useEffect(() => {
    if (verifyState.field !== "code" || !verifyState.message) return;
    setValue("");
    setServerError(verifyState.message);
    inputRef.current?.focus();
  }, [verifyState, setServerError, setValue]);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const wait = Math.max(0, RESEND_AFTER_S - Math.floor((now - sentAt) / 1000));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-bold">{t.auth.sentTitle}</h1>
        <p className="text-muted-foreground leading-relaxed">
          {t.auth.sentBody.replace("{email}", email)}
        </p>
      </div>

      <form
        ref={formRef}
        action={verifyAction}
        noValidate
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          if (!code.reveal()) {
            event.preventDefault();
            inputRef.current?.focus();
          }
        }}
      >
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="sentAt" value={sentAt} />
        <div className="flex flex-col gap-2">
          <Label htmlFor="code">{t.auth.codeLabel}</Label>
          <Input
            ref={inputRef}
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={CODE_LENGTH + 2}
            value={code.value}
            onChange={(event) => {
              code.setValue(event.target.value);
              // Codul întreg, tastat sau lipit, se trimite singur.
              const typed = normalizeCode(event.target.value);
              if (/^\d+$/.test(typed) && typed.length === CODE_LENGTH) {
                queueMicrotask(() => formRef.current?.requestSubmit());
              }
            }}
            onBlur={code.onBlur}
            placeholder="123456"
            aria-invalid={code.error ? true : undefined}
            aria-describedby={code.error ? "code-error" : undefined}
            className="h-12 text-center font-mono text-xl tracking-[0.4em] tabular-nums"
          />
          <FieldError id="code-error" message={code.error} />
        </div>
        <PendingButton
          idle={t.auth.verify}
          busy={t.auth.verifying}
          icon={<LogIn aria-hidden="true" />}
        />
      </form>

      <p className="text-muted-foreground text-sm">{t.auth.sentHint}</p>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="ghost" size="lg" onClick={onChangeEmail}>
          <ArrowLeft aria-hidden="true" />
          {t.auth.changeEmail}
        </Button>
        <form action={resendAction}>
          <input type="hidden" name="email" value={email} />
          <Button type="submit" variant="outline" size="lg" disabled={wait > 0}>
            {wait > 0 ? t.auth.resendIn.replace("{seconds}", String(wait)) : t.auth.resend}
          </Button>
        </form>
      </div>
    </div>
  );
}
