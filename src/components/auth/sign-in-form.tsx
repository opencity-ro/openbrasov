"use client";

import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { ArrowLeft, Loader2, LogIn, Mail } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useActionState, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

import { GoogleIcon } from "@/components/icons/google";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import {
  sendMagicLink,
  signInWithGoogle,
  verifyEmailCode,
  type AuthState,
} from "@/lib/auth/actions";
import { CODE_INPUT_MODE, CODE_LENGTH, CODE_PATTERN, normalizeCode } from "@/lib/forms/code";
import { suggestEmail } from "@/lib/forms/email";
import { codeError, emailError } from "@/lib/forms/messages";
import { clearPendingLogin, savePendingLogin, usePendingLogin } from "@/lib/auth/pending-login";
import { TURNSTILE_FIELD } from "@/lib/auth/turnstile-field";
import { useField } from "@/lib/forms/use-field";
import { t } from "@/lib/messages";
import { cn } from "@/lib/utils";

/** Cât trebuie să treacă până la un cod nou; Supabase refuză oricum cererile mai dese. */
const RESEND_AFTER_S = 60;

/** Erorile cu care ne întoarce fluxul de autentificare, după codul din adresă. */
const ERRORS: Record<string, string> = {
  link: t.auth.errorLink,
  google: t.auth.errorGoogle,
};

const initialState: AuthState = { status: "idle" };

/** Fără cheie (local), verificarea anti-robot lipsește, iar serverul o sare și el. */
const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/** Dovada de la Turnstile, legată de trimiterea pentru care a fost obținută. */
type Proof = { token: string; round: AuthState };

/** Dovada pleacă ascunsă cu formularul; fiecare trimitere de email cere una nouă. */
function ProofField({ token }: { token: string | null }) {
  return <input type="hidden" name={TURNSTILE_FIELD} value={token ?? ""} />;
}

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

  const remembered = usePendingLogin();

  // Verificarea anti-robot (Cloudflare Turnstile), invizibilă pentru aproape
  // oricine: cere un click doar când Cloudflare are dubii. O dovadă se poate
  // folosi o singură dată, deci după fiecare trimitere se cere alta, iar cea
  // veche nu mai contează (e legată de trimiterea dinainte).
  const turnstile = useRef<TurnstileInstance>(null);
  const [proof, setProof] = useState<Proof | null>(null);
  const [proofFailed, setProofFailed] = useState(false);
  // Cât timp Cloudflare nu cere nimic, widgetul stă în afara paginii (fără spațiu gol);
  // intră în pagină doar când chiar trebuie bifat ceva sau ceva n-a mers.
  const [needsClick, setNeedsClick] = useState(false);
  useEffect(() => {
    if (sendState.status !== "idle") turnstile.current?.reset();
  }, [sendState]);
  const token = proof?.round === sendState ? proof.token : null;
  const waitingForProof = Boolean(TURNSTILE_SITE_KEY) && !token;

  // Codul abia trimis se ține minte în filă, ca un refresh să nu te scoată de pe ecranul lui.
  useEffect(() => {
    if (sendState.status === "sent" && sendState.email && sendState.sentAt) {
      savePendingLogin({ email: sendState.email, sentAt: sendState.sentAt });
    }
  }, [sendState]);

  // Cod bun: starea din filă se șterge și pornim spre hartă.
  // O încărcare completă, nu o trecere în aplicație: sesiunea abia scrisă în
  // cookie trebuie citită de la zero de antet și de fereastra de bun venit.
  useEffect(() => {
    if (verifyState.status !== "verified") return;
    clearPendingLogin();
    window.location.assign(new URL("/harta", window.location.origin).href);
  }, [verifyState]);

  // Trimiterea din pagina asta are întâietate; altfel, cea ținută minte în filă.
  const active =
    sendState.status === "sent" && sendState.sentAt !== undefined
      ? { email: sendState.email ?? "", sentAt: sendState.sentAt }
      : remembered;

  const check = TURNSTILE_SITE_KEY ? (
    <div className={needsClick || proofFailed ? "flex flex-col gap-2" : "absolute"}>
      <Turnstile
        ref={turnstile}
        siteKey={TURNSTILE_SITE_KEY}
        options={{
          action: "login",
          appearance: "interaction-only",
          size: "flexible",
          theme: "auto",
          language: "ro",
          responseField: false,
        }}
        onSuccess={(value) => {
          setProofFailed(false);
          setProof({ token: value, round: sendState });
        }}
        onBeforeInteractive={() => setNeedsClick(true)}
        onExpire={() => turnstile.current?.reset()}
        onError={() => setProofFailed(true)}
      />
      {proofFailed && (
        <p role="alert" className="text-destructive text-sm">
          {t.auth.botCheckUnavailable}
        </p>
      )}
    </div>
  ) : null;

  if (active && editingFor !== active.sentAt) {
    return (
      <CodeStep
        key={active.sentAt}
        email={active.email}
        sentAt={active.sentAt}
        verifyState={verifyState}
        verifyAction={verifyAction}
        resendAction={sendAction}
        proof={token}
        waitingForProof={waitingForProof}
        humanCheck={check}
        onChangeEmail={() => {
          clearPendingLogin();
          setEditingFor(active.sentAt);
        }}
      />
    );
  }

  return (
    <EmailStep
      initialEmail={sendState.email ?? active?.email ?? ""}
      serverError={sendState.status === "error" ? sendState : linkError}
      action={sendAction}
      proof={token}
      waitingForProof={waitingForProof}
      humanCheck={check}
    />
  );
}

function EmailStep({
  initialEmail,
  serverError,
  action,
  proof,
  waitingForProof,
  humanCheck,
}: {
  initialEmail: string;
  serverError: { message?: string } | null;
  action: (formData: FormData) => void;
  proof: string | null;
  waitingForProof: boolean;
  /** Verificarea anti-robot; când Cloudflare cere un click, bifa apare chiar deasupra butonului. */
  humanCheck: React.ReactNode;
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
        <ProofField token={proof} />
        {humanCheck}
        <PendingButton
          idle={t.auth.submit}
          busy={t.auth.submitting}
          icon={<Mail aria-hidden="true" />}
          disabled={waitingForProof}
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

/** Cât ocupă mesajul de sub cod: rezervat mereu, ca panoul să nu-și schimbe înălțimea. */
const CODE_MESSAGE_SPACE = "min-h-10";

function CodeStep({
  email,
  sentAt,
  verifyState,
  verifyAction,
  resendAction,
  proof,
  waitingForProof,
  humanCheck,
  onChangeEmail,
}: {
  email: string;
  sentAt: number;
  verifyState: AuthState;
  verifyAction: (formData: FormData) => void;
  resendAction: (formData: FormData) => void;
  proof: string | null;
  waitingForProof: boolean;
  humanCheck: React.ReactNode;
  onChangeEmail: () => void;
}) {
  const code = useField(codeError);
  const formRef = useRef<HTMLFormElement>(null);
  // Codul încercat ultima oară: același cod greșit, lipit din nou, nu mai pleacă
  // la server. Altfel Ctrl+V ținut apăsat ar trimite zeci de cereri pe secundă.
  const lastTried = useRef<string | null>(null);
  // Codul care tocmai a plecat: lipirea și completarea lui îl pot cere de două ori.
  const submitting = useRef(false);

  // Eroarea de la server apare sub câmp, iar codul rămâne vizibil, ca omul să
  // vadă ce a greșit; prima tastă nouă îl înlocuiește.
  const { setServerError } = code;
  useEffect(() => {
    submitting.current = false;
    if (verifyState.field === "code" && verifyState.message) setServerError(verifyState.message);
  }, [verifyState, setServerError]);

  /** Trimite codul complet o singură dată; același cod greșit nu mai pleacă. */
  const trySubmit = (raw: string) => {
    const next = normalizeCode(raw);
    if (next.length !== CODE_LENGTH) return;
    if (next === lastTried.current) {
      if (!submitting.current) setServerError(verifyState.message ?? t.forms.code.wrong);
      return;
    }
    lastTried.current = next;
    submitting.current = true;
    queueMicrotask(() => formRef.current?.requestSubmit());
  };

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const wait = Math.max(0, RESEND_AFTER_S - Math.floor((now - sentAt) / 1000));

  const [before, after] = t.auth.sentBody.split("{email}");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-bold">{t.auth.sentTitle}</h1>
        <p className="text-muted-foreground leading-relaxed">
          {before}
          <strong className="bg-primary/10 text-foreground rounded-md [box-decoration-break:clone] px-1.5 py-0.5 font-semibold [overflow-wrap:anywhere]">
            {email}
          </strong>
          {after}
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
            submitting.current = false;
            return;
          }
          lastTried.current = normalizeCode(code.value);
          submitting.current = true;
        }}
      >
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="sentAt" value={sentAt} />
        <CodeField
          value={code.value}
          error={code.error}
          onChange={(next) => {
            if (normalizeCode(next) !== normalizeCode(code.value))
              code.setValue(normalizeCode(next));
          }}
          // Codul întreg, tastat sau lipit, pleacă singur.
          onComplete={trySubmit}
          onPasteCode={(pasted) => {
            // Lipirea înlocuiește tot codul, chiar și peste unul deja completat.
            const next = normalizeCode(pasted).slice(0, CODE_LENGTH);
            code.setValue(next);
            trySubmit(next);
          }}
          onBlur={code.onBlur}
        />
        <PendingButton
          idle={t.auth.verify}
          busy={t.auth.verifying}
          icon={<LogIn aria-hidden="true" />}
        />
      </form>

      <p className="text-muted-foreground text-sm">{t.auth.sentHint}</p>

      {/* Bifa, când apare, stă lângă „Solicită un cod nou", singurul buton care o cere aici. */}
      {humanCheck}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="ghost" size="lg" onClick={onChangeEmail}>
          <ArrowLeft aria-hidden="true" />
          {t.auth.changeEmail}
        </Button>
        <form action={resendAction}>
          <input type="hidden" name="email" value={email} />
          <ProofField token={proof} />
          <Button type="submit" variant="outline" size="lg" disabled={wait > 0 || waitingForProof}>
            {wait > 0 ? t.auth.resendIn.replace("{seconds}", String(wait)) : t.auth.resend}
          </Button>
        </form>
      </div>
    </div>
  );
}

/**
 * Căsuțele codului. Stă în interiorul formularului ca să știe când se verifică:
 * atunci căsuțele se blochează, iar în dreapta lor se învârte un indicator.
 */
function CodeField({
  value,
  error,
  onChange,
  onComplete,
  onPasteCode,
  onBlur,
}: {
  value: string;
  error: string | null;
  onChange: (value: string) => void;
  onComplete: (value: string) => void;
  onPasteCode: (value: string) => void;
  onBlur: () => void;
}) {
  const { pending } = useFormStatus();
  const half = Math.ceil(CODE_LENGTH / 2);
  const inputRef = useRef<HTMLInputElement>(null);

  /*
   * Un câmp plin se selectează întreg, ca un cod nou, lipit cu Ctrl+V sau
   * tastat, să-l înlocuiască pe cel vechi în loc să fie ignorat. Se întâmplă la
   * fiecare eroare și ori de câte ori omul revine în câmp.
   */
  const selectIfFull = useCallback(() => {
    const input = inputRef.current;
    if (input && input.value.length >= CODE_LENGTH) input.setSelectionRange(0, input.value.length);
  }, []);

  useEffect(() => {
    if (!error || pending) return;
    inputRef.current?.focus();
    selectIfFull();
  }, [error, pending, selectIfFull]);

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="code">{t.auth.codeLabel}</Label>
      <div className="flex min-w-0 items-center gap-3">
        <InputOTP
          ref={inputRef}
          id="code"
          name="code"
          maxLength={CODE_LENGTH}
          pattern={CODE_PATTERN}
          inputMode={CODE_INPUT_MODE}
          autoComplete="one-time-code"
          containerClassName="flex-1"
          autoFocus
          value={value}
          onChange={onChange}
          onComplete={onComplete}
          onBlur={onBlur}
          onFocus={selectIfFull}
          disabled={pending}
          aria-invalid={error ? true : undefined}
          aria-describedby="code-message"
          aria-busy={pending}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData("text");
            if (!pasted) return;
            event.preventDefault();
            onPasteCode(pasted);
          }}
        >
          <InputOTPGroup>
            {Array.from({ length: half }, (_, index) => (
              <InputOTPSlot key={index} index={index} aria-invalid={error ? true : undefined} />
            ))}
          </InputOTPGroup>
          <InputOTPSeparator />
          <InputOTPGroup>
            {Array.from({ length: CODE_LENGTH - half }, (_, index) => (
              <InputOTPSlot
                key={half + index}
                index={half + index}
                aria-invalid={error ? true : undefined}
              />
            ))}
          </InputOTPGroup>
        </InputOTP>
        {/* Locul indicatorului e ținut mereu, ca rândul să nu se miște. */}
        <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center">
          {pending && <Loader2 className="text-muted-foreground size-5 animate-spin" />}
        </span>
      </div>
      <p
        id="code-message"
        role={error ? "alert" : undefined}
        className={cn("text-destructive text-sm leading-5", CODE_MESSAGE_SPACE)}
      >
        {error}
      </p>
    </div>
  );
}
