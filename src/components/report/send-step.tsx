"use client";

import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import {
  ArrowLeft,
  Check,
  CircleCheck,
  Copy,
  ExternalLink,
  Landmark,
  Mail,
  Map as MapIcon,
  Plus,
  Send,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { TURNSTILE_FIELD } from "@/lib/auth/turnstile-field";
import { t } from "@/lib/messages";
import type { ReportNotice } from "@/lib/report/details";
import type { ReportPlace, SentReport } from "@/lib/report/draft";
import {
  composeEmail,
  MAIL_APPS,
  mailLink,
  type MailApp,
  type Petitioner,
  type ReportEmail,
} from "@/lib/report/email";
import { PROFILE_UPDATED_EVENT } from "@/lib/profile/events";
import { HOME_MAX, looksLikeName, NAME_MAX, petitionerProblem } from "@/lib/report/petitioner";
import type { GeoPoint, PreparedPhoto } from "@/lib/report/photo";
import { photosPath } from "@/lib/report/reference";
import type { ReportCategory } from "@/lib/reports/categories";
import { CATEGORY_ROUTES, INSTITUTIONS } from "@/lib/reports/routing";
import { createClient } from "@/lib/supabase/client";

import { Actions } from "./actions";

/**
 * Trimiterea. Pe pasul 4, sub verificare: semnătura (numele și domiciliul, care
 * rămân în browser) și butoanele care deschid emailul gata scris. Primul click
 * salvează sesizarea la noi, ascunsă; urmează ecranul de trimitere, cu „Ai
 * trimis?”, de unde omul poate și să se întoarcă sau să anuleze.
 */

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const SIGN_IN = `/autentificare?next=${encodeURIComponent("/sesizare/noua")}`;

/** Cum a ales omul să trimită: o aplicație web de mail sau „Altă aplicație” (copiat de mână). */
export type SendChoice = Exclude<MailApp, "app"> | "manual";
const CHOICES = ["gmail", "outlook", "yahoo", "manual"] as const;

/** Sigla originală a aplicației (fișierele din `public/brands`), ca s-o recunoști dintr-o privire. */
const BRANDS = new Set<string>(["gmail", "outlook", "yahoo"]);

function AppMark({ app }: { app: SendChoice | MailApp }) {
  if (!BRANDS.has(app)) return <Mail aria-hidden="true" />;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- SVG mic, static: nu are ce optimiza
    <img
      src={`/brands/${app}.svg`}
      alt=""
      width={20}
      height={20}
      className="size-5 shrink-0 object-contain"
    />
  );
}

export function emailFor(
  category: ReportCategory,
  text: string,
  sent: SentReport,
  petitioner: Petitioner,
  point: GeoPoint,
): ReportEmail {
  return composeEmail({
    category,
    text,
    address: sent.address,
    point,
    reference: sent.reference,
    detailsUrl: `${window.location.origin}${photosPath(sent.reference, sent.code)}`,
    petitioner,
  });
}

/**
 * Numele și domiciliul, în două carduri, cu greșelile sub câmp după prima
 * încercare. Cu cont, numele vine din profil dacă rubricile sunt goale, numele
 * a fost ales de om (nu e partea din email pusă automat) și arată a nume real.
 */
export function Signature({
  petitioner,
  onChange,
  remember,
  onRemember,
  tried,
}: {
  petitioner: Petitioner;
  onChange: Dispatch<SetStateAction<Petitioner>>;
  remember: boolean;
  onRemember: (remember: boolean) => void;
  tried: boolean;
}) {
  const id = useId();
  const problem = tried ? petitionerProblem(petitioner) : { first: null, last: null, home: null };
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    // Numele din cont intră în rubrici doar dacă sunt goale și dacă arată a nume real
    // (un nume vechi ca „rafa_99” nu e un nume de petiție).
    const fill = (displayName: string) => {
      const [first = "", ...rest] = displayName.trim().split(/\s+/);
      const last = rest.join(" ");
      if (!looksLikeName(first) || (last && !looksLikeName(last))) return;
      onChange((current) =>
        current.first.trim() || current.last.trim()
          ? current
          : { ...current, first: first.slice(0, NAME_MAX), last: last.slice(0, NAME_MAX) },
      );
    };
    // Omul tocmai și-a ales numele în fereastra de bun venit.
    const onNamed = (event: Event) => {
      const name = (event as CustomEvent<{ name?: string }>).detail?.name;
      if (name) fill(name);
    };
    window.addEventListener(PROFILE_UPDATED_EVENT, onNamed);

    const supabase = createClient();
    void supabase.auth.getSession().then(async ({ data }) => {
      const user = data.session?.user;
      setSignedIn(Boolean(user));
      if (!user) return;
      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name, onboarded_at")
        .eq("id", user.id)
        .maybeSingle();
      // Înainte de bun venit, numele din profil e partea din email de dinainte de „@”.
      if (profile?.onboarded_at) fill(profile.display_name ?? "");
    });
    return () => window.removeEventListener(PROFILE_UPDATED_EVENT, onNamed);
  }, [onChange]);

  const field = (key: "first" | "last", label: string, autoComplete: string) => (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <Label htmlFor={`${id}-${key}`} className="sr-only">
        {label}
      </Label>
      <Input
        id={`${id}-${key}`}
        name={key}
        required
        placeholder={label}
        autoComplete={autoComplete}
        maxLength={NAME_MAX}
        value={petitioner[key]}
        aria-invalid={problem[key] ? true : undefined}
        aria-describedby={problem[key] ? `${id}-${key}-error` : `${id}-name-why`}
        onChange={(event) => onChange({ ...petitioner, [key]: event.target.value })}
      />
      {problem[key] && (
        <p id={`${id}-${key}-error`} className="text-destructive text-sm">
          {t.report.send[problem[key]]}
        </p>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby={`${id}-name-title`} className={CARD}>
        <CardHead id={`${id}-name`} title={t.report.send.nameTitle} why={t.report.send.nameWhy} />
        <div className="flex flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row">
          {field("first", t.report.send.firstLabel, "given-name")}
          {field("last", t.report.send.lastLabel, "family-name")}
        </div>
        {signedIn === false && (
          <p className="text-muted-foreground text-sm">
            {t.report.send.accountAsk}{" "}
            <Link
              href={SIGN_IN}
              className="text-foreground font-medium underline underline-offset-4 hover:no-underline"
            >
              {t.report.send.accountLink}
            </Link>
          </p>
        )}
      </section>

      <section aria-labelledby={`${id}-home-title`} className={CARD}>
        <CardHead id={`${id}-home`} title={t.report.send.homeTitle} why={t.report.send.homeWhy} />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-home-input`} className="sr-only">
            {t.report.send.homeTitle}
          </Label>
          <Input
            id={`${id}-home-input`}
            name="home"
            required
            placeholder={t.report.send.homePlaceholder}
            autoComplete="street-address"
            maxLength={HOME_MAX}
            value={petitioner.home}
            aria-invalid={problem.home ? true : undefined}
            aria-describedby={problem.home ? `${id}-home-error` : `${id}-home-why`}
            onChange={(event) => onChange({ ...petitioner, home: event.target.value })}
          />
          {problem.home && (
            <p id={`${id}-home-error`} className="text-destructive text-sm">
              {t.report.send[problem.home]}
            </p>
          )}
        </div>
        <label className="flex items-start gap-2.5 text-sm leading-snug">
          <Checkbox
            checked={remember}
            onCheckedChange={(value) => onRemember(value === true)}
            className="mt-0.5"
          />
          <span>
            {t.report.send.remember}{" "}
            <span className="text-muted-foreground">{t.report.send.rememberNote}</span>
          </span>
        </label>
      </section>
    </div>
  );
}

/** Cum pleacă sesizarea: din emailul omului, nu de la noi. */
export function SendNote() {
  return (
    <p className="text-muted-foreground flex gap-2.5 px-1 text-sm leading-relaxed">
      <Mail className="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>
        <strong className="text-foreground font-semibold">{t.report.send.fromYouLead}</strong>{" "}
        {t.report.send.fromYou}
      </span>
    </p>
  );
}

const CARD = "border-border bg-card flex flex-col gap-3 rounded-2xl border p-4 sm:p-5";

/** Titlul unui card cu date cerute, steluța de obligatoriu și de ce le cerem. */
function CardHead({ id, title, why }: { id: string; title: string; why: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <h2 id={`${id}-title`} className="font-semibold">
        {title}{" "}
        <span className="text-destructive" aria-hidden="true">
          *
        </span>
      </h2>
      <p id={`${id}-why`} className="text-muted-foreground text-sm leading-snug">
        {why}
      </p>
    </div>
  );
}

/**
 * Bara de jos a pasului 4: înapoi și aplicațiile de mail. Fila aplicației se
 * deschide chiar în click (altfel browserul o blochează), iar adresa ei vine
 * după ce sesizarea e salvată la noi.
 */
export function SendBar({
  category,
  place,
  photo,
  context,
  text,
  notice,
  petitioner,
  onInvalid,
  onSent,
  onBack,
}: {
  category: ReportCategory;
  place: ReportPlace;
  /** `null` când sesizarea pleacă fără poză. */
  photo: PreparedPhoto | null;
  context: PreparedPhoto | null;
  /** `null` cât textul nu e gata de trimis. */
  text: string | null;
  /** Ce află echipa despre sesizare: cum s-a ales categoria, bifele, textul inițial. */
  notice: ReportNotice;
  petitioner: Petitioner;
  /** Semnătura lipsește: câmpurile își arată greșelile. */
  onInvalid: () => void;
  onSent: (sent: SentReport, via: SendChoice) => void;
  onBack: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const turnstile = useRef<TurnstileInstance>(null);
  const [proof, setProof] = useState<string | null>(null);
  const [needsClick, setNeedsClick] = useState(false);
  /** Pe telefon, aplicațiile stau într-un panou de jos, ca bara să aibă un rând. */
  const [picking, setPicking] = useState(false);
  const waitingForProof = Boolean(TURNSTILE_SITE_KEY) && !proof;

  const send = async (choice: SendChoice) => {
    const problem = petitionerProblem(petitioner);
    if (problem.first || problem.last || problem.home || text === null) {
      onInvalid();
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>("[aria-invalid='true']")?.focus(),
      );
      return;
    }
    setError(null);
    const web = choice === "gmail" || choice === "outlook" || choice === "yahoo";
    const tab = web ? window.open("about:blank", "_blank") : null;
    if (tab) tab.opener = null;

    const form = new FormData();
    form.append("category", category);
    form.append("text", text);
    form.append("latitude", String(place.point.latitude));
    form.append("longitude", String(place.point.longitude));
    if (place.spot) form.append("spot", place.spot);
    if (photo) form.append("photo", photo.blob);
    if (photo && context) form.append("context", context.blob);
    if (proof) form.append(TURNSTILE_FIELD, proof);
    // Pentru echipă: numele (fără domiciliu) și cum s-a ajuns la text.
    form.append("first", petitioner.first.trim());
    form.append("last", petitioner.last.trim());
    form.append("category_source", notice.categorySource);
    if (notice.aiCategory) form.append("ai_category", notice.aiCategory);
    for (const check of notice.checks) form.append("check", check);
    form.append("short_description", notice.description);
    form.append("text_author", notice.textAuthor);
    form.append("original_text", notice.originalText);

    setBusy(true);
    const body = (await fetch("/api/sesizare", { method: "POST", body: form })
      .then((response) => response.json())
      .catch(() => null)) as (Partial<SentReport> & { ok?: boolean; reason?: string }) | null;
    setBusy(false);
    setProof(null);
    turnstile.current?.reset();

    if (!body?.ok || !body.reference || !body.code || !body.token || !body.address) {
      tab?.close();
      setError(
        body?.reason === "limit"
          ? t.report.send.limit
          : body?.reason === "bot"
            ? t.report.send.bot
            : t.report.send.failed,
      );
      return;
    }
    const sent: SentReport = {
      reference: body.reference,
      code: body.code,
      token: body.token,
      address: body.address,
      confirmed: false,
      photos: body.photos !== false,
    };
    const email = emailFor(category, text, sent, petitioner, place.point);
    if (web && tab) tab.location.href = mailLink(choice, email);
    // Fila blocată: ecranul de trimitere arată toate căile, cu copiere.
    onSent(sent, web && !tab ? "manual" : choice);
  };

  const apps = (inSheet: boolean) =>
    CHOICES.map((choice) => (
      <Button
        key={choice}
        variant="outline"
        size="xl"
        className={inSheet ? "justify-start text-sm" : "text-sm"}
        disabled={busy || waitingForProof}
        onClick={() => {
          // Fila aplicației se deschide tot în click-ul ăsta, înainte să se închidă panoul.
          void send(choice);
          setPicking(false);
        }}
      >
        <AppMark app={choice} />
        {t.report.send.apps[choice]}
      </Button>
    ));

  return (
    <>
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
      <Actions>
        <div className="flex w-full flex-col gap-3 lg:flex-row lg:items-center">
          <div className="flex items-center gap-3 lg:flex-1">
            <Button
              variant="outline"
              size="xl"
              className="text-sm"
              onClick={onBack}
              disabled={busy}
            >
              <ArrowLeft aria-hidden="true" />
              {t.report.back}
            </Button>
            <p
              role={error ? "alert" : undefined}
              className={
                error
                  ? "text-destructive hidden text-sm leading-snug font-medium sm:block"
                  : "text-muted-foreground hidden text-sm leading-snug lg:block"
              }
            >
              {error ?? (busy ? t.report.send.preparing : t.report.send.barHint)}
            </p>
            <Button
              size="xl"
              className="ml-auto text-sm sm:hidden"
              disabled={busy || waitingForProof}
              onClick={() => setPicking(true)}
            >
              <Send aria-hidden="true" />
              {busy ? t.report.send.preparing : t.report.send.sendButton}
            </Button>
          </div>
          {error && (
            <p role="alert" className="text-destructive text-sm leading-snug font-medium sm:hidden">
              {error}
            </p>
          )}
          <div className="hidden gap-2 sm:flex sm:flex-wrap">{apps(false)}</div>
        </div>
      </Actions>
      <Sheet open={picking} onOpenChange={setPicking}>
        <SheetContent
          side="bottom"
          className="gap-4 px-4 pt-5 pb-[calc(env(safe-area-inset-bottom)+1rem)]"
        >
          <div className="flex flex-col gap-1 pr-12">
            <SheetTitle>{t.report.send.sheetTitle}</SheetTitle>
            <SheetDescription>{t.report.send.barHint}</SheetDescription>
          </div>
          <div className="flex flex-col gap-2">{apps(true)}</div>
        </SheetContent>
      </Sheet>
    </>
  );
}

const POLL_MS = 4000;

/**
 * Ecranul de trimitere: emailul e deja deschis în aplicația aleasă. Aici îl
 * poți redeschide în alta, copia de mână, confirma că a plecat sau poți renunța
 * de tot. Înapoi nu se mai poate: sesizarea are deja ID-ul ei.
 */
export function SendScreen({
  category,
  email,
  sent,
  via,
  onConfirmed,
  onCancel,
}: {
  category: ReportCategory;
  email: ReportEmail;
  sent: SentReport;
  via: SendChoice | null;
  onConfirmed: () => void;
  onCancel: () => void;
}) {
  const [busy, setBusy] = useState<"confirm" | "cancel" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const manual = via === "manual";
  const toPrimaria = CATEGORY_ROUTES[category].to.includes("primaria");

  const call = (path: string) =>
    fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference: sent.reference, token: sent.token }),
    })
      .then((response) => response.ok)
      .catch(() => false);

  // Copia din BCC confirmă sesizarea la server; ecranul află singur, fără buton.
  const confirmed = useRef(onConfirmed);
  useEffect(() => {
    confirmed.current = onConfirmed;
  });
  useEffect(() => {
    let live = true;
    const check = async () => {
      if (document.hidden) return;
      const answer = (await fetch("/api/sesizare/stare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: sent.reference, token: sent.token }),
      })
        .then((response) => (response.ok ? response.json() : null))
        .catch(() => null)) as { sent?: boolean } | null;
      if (live && answer?.sent) confirmed.current();
    };
    // ponytail: întrebare la 4 secunde, cât e fila deschisă; Realtime dacă devin multe.
    const timer = setInterval(() => void check(), POLL_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [sent.reference, sent.token]);

  const act = async (kind: "confirm" | "cancel") => {
    setBusy(kind);
    setError(null);
    const ok = await call(kind === "confirm" ? "/api/sesizare/trimis" : "/api/sesizare/anulare");
    setBusy(null);
    if (!ok) {
      setError(kind === "confirm" ? t.report.send.confirmFailed : t.report.send.undoFailed);
      return;
    }
    (kind === "confirm" ? onConfirmed : onCancel)();
  };

  const copies = (
    <div className="flex flex-col gap-2">
      <p className="text-muted-foreground text-sm">{t.report.send.copyLead}</p>
      <div className="flex flex-wrap gap-2">
        <CopyButton label={t.report.send.copyTo} value={email.to.join(", ")} />
        <CopyButton label={t.report.send.copySubject} value={email.subject} />
        <CopyButton label={t.report.send.copyBody} value={email.body} />
      </div>
    </div>
  );

  return (
    <>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="font-heading text-3xl font-bold">
            {manual ? t.report.send.manualTitle : t.report.send.sentTitle}
          </h1>
          <p className="text-muted-foreground max-w-prose leading-relaxed">
            {manual ? t.report.send.manualBody : t.report.send.sentBody}
          </p>
        </div>

        <p className="flex flex-col gap-0.5">
          <span className="text-muted-foreground text-sm">{t.report.send.referenceLabel}</span>
          <span className="font-heading text-2xl font-bold tabular-nums">{sent.reference}</span>
        </p>

        {manual && copies}

        <div className="flex flex-col gap-2">
          <p className="text-muted-foreground text-sm">{t.report.send.openAgain}</p>
          <div className="flex flex-wrap gap-2">
            {MAIL_APPS.map((app) => (
              <Button key={app} asChild variant="outline">
                <a
                  href={mailLink(app, email)}
                  target={app === "app" ? undefined : "_blank"}
                  rel="noopener noreferrer"
                >
                  <AppMark app={app} />
                  {t.report.send.apps[app]}
                </a>
              </Button>
            ))}
          </div>
          {!manual && <div className="mt-2">{copies}</div>}
        </div>

        {toPrimaria && (
          <div className="text-muted-foreground flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:gap-3">
            <p className="flex items-start gap-2">
              <Landmark className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {t.report.send.platform}
            </p>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="shrink-0 self-start sm:self-center"
            >
              <a href={INSTITUTIONS.primaria.platform} target="_blank" rel="noopener noreferrer">
                {t.report.send.platformButton}
                <ExternalLink aria-hidden="true" />
              </a>
            </Button>
          </div>
        )}

        <p className="text-muted-foreground text-sm">{t.report.send.expireNote}</p>

        {asking && (
          <div
            role="alertdialog"
            aria-labelledby="cancel-ask"
            className="border-destructive/25 bg-destructive/5 flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <p id="cancel-ask" className="text-sm font-medium">
              {t.report.send.cancelAsk}
            </p>
            <div className="flex shrink-0 gap-2">
              <Button variant="outline" size="sm" onClick={() => setAsking(false)}>
                {t.report.send.cancelNo}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                disabled={busy !== null}
                onClick={() => void act("cancel")}
              >
                {t.report.send.cancelYes}
              </Button>
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="text-destructive text-sm font-medium">
            {error}
          </p>
        )}
      </div>

      <Actions>
        <Button
          variant="outline"
          size="xl"
          className="text-sm"
          disabled={busy !== null}
          onClick={() => setAsking(true)}
        >
          <X aria-hidden="true" />
          {t.report.send.cancel}
        </Button>
        <Button
          size="xl"
          className="flex-1 text-sm sm:ml-auto sm:flex-none"
          disabled={busy !== null}
          onClick={() => void act("confirm")}
        >
          <Send aria-hidden="true" />
          {busy === "confirm" ? t.report.send.confirming : t.report.send.confirm}
        </Button>
      </Actions>
    </>
  );
}

/**
 * Copiază textul. `navigator.clipboard` există doar pe HTTPS sau localhost; pe o
 * adresă din rețeaua locală (site-ul deschis de pe telefon) lipsește, așa că
 * atunci copiem prin selecție, cum făceau browserele dinainte.
 */
async function copyText(value: string): Promise<void> {
  if (navigator.clipboard) return navigator.clipboard.writeText(value);
  const area = document.createElement("textarea");
  area.value = value;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.append(area);
  area.select();
  const copied = document.execCommand("copy");
  area.remove();
  if (!copied) throw new Error("copy failed");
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
        void copyText(value).then(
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

/** Sesizarea a plecat: numărul ei și drumul mai departe. */
export function SentDone({ reference, onRestart }: { reference: string; onRestart: () => void }) {
  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-1 sm:justify-center">
        <CircleCheck className="text-primary size-12" aria-hidden="true" />
        <h1 className="font-heading text-3xl font-bold">{t.report.send.doneTitle}</h1>
        <p className="flex flex-col gap-0.5">
          <span className="text-muted-foreground text-sm">{t.report.send.referenceLabel}</span>
          <span className="font-heading text-2xl font-bold tabular-nums">{reference}</span>
        </p>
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
