"use client";

import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import {
  ArrowLeft,
  Check,
  CircleCheck,
  Copy,
  ExternalLink,
  Landmark,
  LogIn,
  Mail,
  Map as MapIcon,
  Plus,
  Send,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TURNSTILE_FIELD } from "@/lib/auth/turnstile-field";
import { t } from "@/lib/messages";
import type { ReportPlace, SentReport } from "@/lib/report/draft";
import { composeEmail, MAIL_APPS, mailLink, type Petitioner } from "@/lib/report/email";
import {
  forgetPetitionerInTab,
  HOME_MAX,
  loadPetitioner,
  NAME_MAX,
  petitionerProblem,
  savePetitioner,
} from "@/lib/report/petitioner";
import type { PreparedPhoto } from "@/lib/report/photo";
import { photosPath } from "@/lib/report/reference";
import type { ReportCategory } from "@/lib/reports/categories";
import { CATEGORY_ROUTES, INSTITUTIONS } from "@/lib/reports/routing";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

import { Actions } from "./actions";

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const SIGN_IN = `/autentificare?next=${encodeURIComponent("/sesizare/noua")}`;
const EMPTY: Petitioner = { name: "", home: "" };

/**
 * Trimiterea: întâi semnătura (numele și domiciliul, care rămân în browser),
 * apoi emailul gata scris, deschis în aplicația de mail a omului, apoi
 * confirmarea că a plecat, după care sesizarea apare pe hartă.
 */
export function SendStep({
  category,
  place,
  photo,
  context,
  text,
  sent,
  onSent,
  onConfirmed,
  onBack,
  onRestart,
}: {
  category: ReportCategory;
  place: ReportPlace;
  photo: PreparedPhoto;
  context: PreparedPhoto | null;
  text: string;
  sent: SentReport | null;
  onSent: (sent: SentReport) => void;
  onConfirmed: () => void;
  onBack: () => void;
  onRestart: () => void;
}) {
  const [petitioner, setPetitioner] = useState<Petitioner>(EMPTY);
  const [remember, setRemember] = useState(false);
  useEffect(() => {
    void Promise.resolve().then(() => {
      const stored = loadPetitioner();
      if (stored.petitioner) setPetitioner(stored.petitioner);
      setRemember(stored.remembered);
    });
  }, []);

  if (sent?.confirmed) return <Done reference={sent.reference} onRestart={onRestart} />;
  if (sent) {
    return (
      <Ready
        category={category}
        text={text}
        sent={sent}
        petitioner={petitioner}
        onPetitioner={setPetitioner}
        onConfirmed={() => {
          forgetPetitionerInTab();
          onConfirmed();
        }}
      />
    );
  }
  return (
    <Prepare
      category={category}
      place={place}
      photo={photo}
      context={context}
      text={text}
      petitioner={petitioner}
      onPetitioner={setPetitioner}
      remember={remember}
      onRemember={setRemember}
      onSent={onSent}
      onBack={onBack}
    />
  );
}

/** Numele și domiciliul, cu greșelile sub câmp după prima încercare. */
function Signature({
  petitioner,
  onChange,
  tried,
}: {
  petitioner: Petitioner;
  onChange: (petitioner: Petitioner) => void;
  tried: boolean;
}) {
  const id = useId();
  const problem = tried ? petitionerProblem(petitioner) : { name: null, home: null };
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-name`}>{t.report.send.nameLabel}</Label>
        <Input
          id={`${id}-name`}
          name="name"
          autoComplete="name"
          maxLength={NAME_MAX}
          value={petitioner.name}
          aria-invalid={problem.name ? true : undefined}
          aria-describedby={problem.name ? `${id}-name-error` : undefined}
          onChange={(event) => onChange({ ...petitioner, name: event.target.value })}
        />
        {problem.name && (
          <p id={`${id}-name-error`} className="text-destructive text-sm">
            {t.report.send[problem.name]}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-home`}>{t.report.send.homeLabel}</Label>
        <Input
          id={`${id}-home`}
          name="home"
          autoComplete="street-address"
          maxLength={HOME_MAX}
          value={petitioner.home}
          aria-invalid={problem.home ? true : undefined}
          aria-describedby={`${id}-home-hint${problem.home ? ` ${id}-home-error` : ""}`}
          onChange={(event) => onChange({ ...petitioner, home: event.target.value })}
        />
        {problem.home && (
          <p id={`${id}-home-error`} className="text-destructive text-sm">
            {t.report.send[problem.home]}
          </p>
        )}
      </div>
      <p id={`${id}-home-hint`} className="text-muted-foreground text-sm sm:col-span-2">
        {t.report.send.homeHint}
      </p>
    </div>
  );
}

function Prepare({
  category,
  place,
  photo,
  context,
  text,
  petitioner,
  onPetitioner,
  remember,
  onRemember,
  onSent,
  onBack,
}: {
  category: ReportCategory;
  place: ReportPlace;
  photo: PreparedPhoto;
  context: PreparedPhoto | null;
  text: string;
  petitioner: Petitioner;
  onPetitioner: (petitioner: Petitioner) => void;
  remember: boolean;
  onRemember: (remember: boolean) => void;
  onSent: (sent: SentReport) => void;
  onBack: () => void;
}) {
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    void createClient()
      .auth.getSession()
      .then(({ data }) => setSignedIn(Boolean(data.session)));
  }, []);

  // Dovada Turnstile e de unică folosință: după fiecare încercare se cere alta.
  const turnstile = useRef<TurnstileInstance>(null);
  const [proof, setProof] = useState<string | null>(null);
  const [needsClick, setNeedsClick] = useState(false);
  const waitingForProof = Boolean(TURNSTILE_SITE_KEY) && !proof;

  const submit = async () => {
    setTried(true);
    const problem = petitionerProblem(petitioner);
    if (problem.name || problem.home) {
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>("[aria-invalid='true']")?.focus(),
      );
      return;
    }
    savePetitioner(petitioner, remember);
    setBusy(true);
    setError(null);

    const form = new FormData();
    form.append("category", category);
    form.append("text", text);
    form.append("latitude", String(place.point.latitude));
    form.append("longitude", String(place.point.longitude));
    if (place.spot) form.append("spot", place.spot);
    form.append("photo", photo.blob);
    if (context) form.append("context", context.blob);
    if (proof) form.append(TURNSTILE_FIELD, proof);

    const answer = await fetch("/api/sesizare", { method: "POST", body: form })
      .then(async (response) => ({ status: response.status, body: await response.json() }))
      .catch(() => null);
    setBusy(false);
    setProof(null);
    turnstile.current?.reset();

    const body = answer?.body as Partial<SentReport> & { ok?: boolean; reason?: string };
    if (body?.ok && body.reference && body.code && body.token && body.address) {
      onSent({
        reference: body.reference,
        code: body.code,
        token: body.token,
        address: body.address,
        confirmed: false,
      });
      return;
    }
    setError(
      body?.reason === "limit"
        ? t.report.send.limit
        : body?.reason === "bot"
          ? t.report.send.bot
          : t.report.send.failed,
    );
  };

  return (
    <>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="font-heading text-3xl font-bold">{t.report.send.title}</h1>
          <p className="text-muted-foreground leading-relaxed">{t.report.send.intro}</p>
        </div>

        {signedIn === false && (
          <section className="border-primary/20 bg-primary/5 flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="flex flex-col gap-1">
              <h2 className="font-semibold">{t.report.send.guestTitle}</h2>
              <p className="text-muted-foreground text-sm leading-relaxed">
                {t.report.send.guestBody}
              </p>
            </div>
            <Button asChild variant="outline" className="self-start sm:self-center">
              <Link href={SIGN_IN}>
                <LogIn aria-hidden="true" />
                {t.report.send.guestButton}
              </Link>
            </Button>
          </section>
        )}

        <Signature petitioner={petitioner} onChange={onPetitioner} tried={tried} />

        <label className="flex items-center gap-3 text-sm">
          <Checkbox checked={remember} onCheckedChange={(value) => onRemember(value === true)} />
          {t.report.send.remember}
        </label>

        {TURNSTILE_SITE_KEY && (
          <div className={needsClick ? "flex flex-col gap-2" : "absolute"}>
            <Turnstile
              ref={turnstile}
              siteKey={TURNSTILE_SITE_KEY}
              options={{
                action: "report",
                appearance: "interaction-only",
                size: "flexible",
                theme: "auto",
                language: "ro",
                responseField: false,
              }}
              onSuccess={setProof}
              onBeforeInteractive={() => setNeedsClick(true)}
              onExpire={() => turnstile.current?.reset()}
              onError={() => setError(t.report.send.bot)}
            />
          </div>
        )}

        {error && (
          <p role="alert" className="text-destructive text-sm font-medium">
            {error}
          </p>
        )}
      </div>

      <Actions>
        <Button variant="outline" size="xl" className="text-sm" onClick={onBack} disabled={busy}>
          <ArrowLeft aria-hidden="true" />
          {t.report.back}
        </Button>
        <Button
          size="xl"
          className="flex-1 text-sm sm:flex-none"
          disabled={busy || waitingForProof}
          onClick={() => void submit()}
        >
          <Mail aria-hidden="true" />
          {busy ? t.report.send.preparing : t.report.send.prepare}
        </Button>
      </Actions>
    </>
  );
}

function Ready({
  category,
  text,
  sent,
  petitioner,
  onPetitioner,
  onConfirmed,
}: {
  category: ReportCategory;
  text: string;
  sent: SentReport;
  petitioner: Petitioner;
  onPetitioner: (petitioner: Petitioner) => void;
  onConfirmed: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  // Semnătura vine din filă; fără ea (stocare oprită), omul o scrie din nou aici.
  const signed = !Object.values(petitionerProblem(petitioner)).some(Boolean);

  const email = useMemo(
    () =>
      composeEmail({
        category,
        text,
        address: sent.address,
        reference: sent.reference,
        photosUrl: `${window.location.origin}${photosPath(sent.reference, sent.code)}`,
        petitioner,
      }),
    [category, text, sent, petitioner],
  );
  const toPrimaria = CATEGORY_ROUTES[category].to.includes("primaria");

  const confirm = async () => {
    setBusy(true);
    setError(false);
    const ok = await fetch("/api/sesizare/trimis", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference: sent.reference, token: sent.token }),
    })
      .then((response) => response.ok)
      .catch(() => false);
    setBusy(false);
    if (ok) onConfirmed();
    else setError(true);
  };

  return (
    <>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="font-heading text-3xl font-bold">{t.report.send.readyTitle}</h1>
          <p className="text-muted-foreground leading-relaxed">{t.report.send.readyBody}</p>
        </div>

        <Reference reference={sent.reference} />

        {!signed && <Signature petitioner={petitioner} onChange={onPetitioner} tried />}

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {MAIL_APPS.map((app) => (
            <Button
              key={app}
              asChild
              variant="outline"
              size="xl"
              className={cn("text-sm", !signed && "pointer-events-none opacity-50")}
            >
              <a
                href={mailLink(app, email)}
                target={app === "app" ? undefined : "_blank"}
                rel="noopener noreferrer"
                aria-disabled={!signed || undefined}
                tabIndex={signed ? undefined : -1}
              >
                <Mail aria-hidden="true" />
                {t.report.send.apps[app]}
              </a>
            </Button>
          ))}
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-muted-foreground text-sm">{t.report.send.copyTitle}</p>
          <div className="flex flex-wrap gap-2">
            <CopyButton label={t.report.send.copyTo} value={email.to.join(", ")} />
            <CopyButton label={t.report.send.copySubject} value={email.subject} />
            <CopyButton label={t.report.send.copyBody} value={email.body} />
          </div>
        </div>

        {toPrimaria && (
          <p className="text-muted-foreground flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:gap-3">
            <span className="flex items-center gap-2">
              <Landmark className="size-4 shrink-0" aria-hidden="true" />
              {t.report.send.platform}
            </span>
            <Button asChild variant="outline" size="sm" className="self-start">
              <a href={INSTITUTIONS.primaria.platform} target="_blank" rel="noopener noreferrer">
                {t.report.send.platformButton}
                <ExternalLink aria-hidden="true" />
              </a>
            </Button>
          </p>
        )}

        <section className="border-border bg-muted/40 flex flex-col gap-1 rounded-2xl border p-4 sm:p-5">
          <h2 className="font-semibold">{t.report.send.askTitle}</h2>
          <p className="text-muted-foreground text-sm leading-relaxed">{t.report.send.askBody}</p>
          <p className="text-muted-foreground text-sm">{t.report.send.expireNote}</p>
          {error && (
            <p role="alert" className="text-destructive mt-1 text-sm font-medium">
              {t.report.send.confirmFailed}
            </p>
          )}
        </section>
      </div>

      <Actions>
        <Button
          size="xl"
          className="flex-1 text-sm sm:flex-none"
          disabled={busy}
          onClick={() => void confirm()}
        >
          <Send aria-hidden="true" />
          {busy ? t.report.send.confirming : t.report.send.confirm}
        </Button>
      </Actions>
    </>
  );
}

function Reference({ reference }: { reference: string }) {
  return (
    <p className="flex flex-col gap-0.5">
      <span className="text-muted-foreground text-sm">{t.report.send.referenceLabel}</span>
      <span className="font-heading text-2xl font-bold tabular-nums">{reference}</span>
    </p>
  );
}

function CopyButton({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() =>
        void navigator.clipboard.writeText(value).then(
          () => setCopied(true),
          () => toast.error(t.report.send.copyFailed),
        )
      }
    >
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      <span aria-live="polite">{copied ? t.report.send.copied : label}</span>
    </Button>
  );
}

function Done({ reference, onRestart }: { reference: string; onRestart: () => void }) {
  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-1 sm:justify-center">
        <CircleCheck className="text-primary size-12" aria-hidden="true" />
        <h1 className="font-heading text-3xl font-bold">{t.report.send.doneTitle}</h1>
        <Reference reference={reference} />
        <p className="text-muted-foreground max-w-prose leading-relaxed">
          {t.report.send.doneBody}
        </p>
      </div>
      <Actions>
        <Button asChild size="xl" className="flex-1 text-sm sm:flex-none">
          <Link href="/harta">
            <MapIcon aria-hidden="true" />
            {t.report.send.doneMap}
          </Link>
        </Button>
        <Button variant="outline" size="xl" className="text-sm" onClick={onRestart}>
          <Plus aria-hidden="true" />
          {t.report.send.doneNew}
        </Button>
      </Actions>
    </>
  );
}
