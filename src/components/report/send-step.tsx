"use client";

import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import {
  ArrowLeft,
  Check,
  CircleCheck,
  Clock,
  Copy,
  ExternalLink,
  Info,
  Landmark,
  Mail,
  Map as MapIcon,
  Plus,
  Send,
  TriangleAlert,
  User,
  X,
  Bookmark,
  Share2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { TURNSTILE_FIELD } from "@/lib/auth/turnstile-field";
import { t } from "@/lib/messages";
import type { ReportNotice } from "@/lib/report/details";
import { draftAge, keepConfirmedOnce, type ReportPlace, type SentReport } from "@/lib/report/draft";
import {
  appMailLink,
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
import { categoryLabel, type ReportCategory } from "@/lib/reports/categories";
import { CATEGORY_ROUTES, INSTITUTIONS } from "@/lib/reports/routing";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

import { Actions } from "./actions";
import { AiRating } from "./ai-rating";

/**
 * Trimiterea. Pe pasul 4, sub verificare: semnătura (numele și domiciliul, care
 * rămân în browser) și butoanele care deschid emailul gata scris. Primul click
 * salvează sesizarea la noi, ascunsă; urmează ecranul de trimitere, care
 * așteaptă copia emailului și trece singur pe „Confirmată”.
 */

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const SIGN_IN = `/autentificare?next=${encodeURIComponent("/sesizare/noua")}`;

/** Cum a ales omul să trimită: o aplicație web de mail sau „Altă aplicație” (copiat de mână). */
export type SendChoice = Exclude<MailApp, "app"> | "manual";
const CHOICES = ["gmail", "outlook", "yahoo", "manual"] as const;

/** Sigla originală a aplicației (fișierele din `public/brands`), ca s-o recunoști dintr-o privire. */
const BRANDS = new Set<string>(["gmail", "outlook", "yahoo", "facebook", "whatsapp"]);

function AppMark({ app }: { app: SendChoice | MailApp | "facebook" | "whatsapp" }) {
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
  /** ID-ul sesizării inițiale, când aceasta o susține. */
  supports: string | null = null,
): ReportEmail {
  return composeEmail({
    category,
    text,
    address: sent.address,
    point,
    reference: sent.reference,
    detailsUrl: `${window.location.origin}${photosPath(sent.reference, sent.code)}`,
    petitioner,
    supports: supports ? `${window.location.origin}/sesizare/${supports}` : null,
  });
}

/** Omul confirmă că datele sunt corecte; fără bifă, aplicațiile de mail stau închise. */
export function Agreement({
  agreed,
  onAgree,
}: {
  agreed: boolean;
  onAgree: (agreed: boolean) => void;
}) {
  return (
    <label
      className={cn(
        "flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm leading-snug font-medium transition-colors lg:self-end",
        agreed ? "border-primary/40 bg-primary/5" : "border-border bg-card",
      )}
    >
      <Checkbox
        checked={agreed}
        onCheckedChange={(value) => onAgree(value === true)}
        aria-required="true"
        className="mt-0.5"
      />
      <span>
        {t.report.send.agree}
        <span className="text-destructive" aria-hidden="true">
          {" "}
          *
        </span>
      </span>
    </label>
  );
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
  supports = null,
  agreed,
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
  /** ID-ul sesizării pe care o susține aceasta, dacă omul a ales asta. */
  supports?: string | null;
  /** Omul a bifat că datele sunt corecte și își asumă sesizarea. */
  agreed: boolean;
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
  const locked = busy || waitingForProof || !agreed;

  const send = async (choice: SendChoice) => {
    const problem = petitionerProblem(petitioner);
    if (problem.first || problem.last || problem.home || text === null || !agreed) {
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
    if (notice.categoryMs !== null) form.append("category_ms", String(notice.categoryMs));
    if (notice.textMs !== null) form.append("text_ms", String(notice.textMs));
    const age = draftAge();
    if (age !== null) form.append("create_ms", String(age));
    form.append("agreed", "1");
    if (supports) form.append("supports", supports);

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
    const email = emailFor(category, text, sent, petitioner, place.point, supports);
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
        disabled={locked}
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
              {error ??
                (busy
                  ? t.report.send.preparing
                  : agreed
                    ? t.report.send.barHint
                    : t.report.send.agreeHint)}
            </p>
            <Button
              size="xl"
              className="ml-auto text-sm sm:hidden"
              disabled={locked}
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

/** Timpul de la deschiderea emailului, ca un cronometru: „07:12”. */
const elapsed = (seconds: number) =>
  [Math.floor(seconds / 60), seconds % 60].map((part) => String(part).padStart(2, "0")).join(":");

/** Starea sesizării: în așteptare (cu punct care pulsează) sau confirmată. */
function StatusBadge({ confirmed }: { confirmed: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold",
        confirmed ? "bg-primary/12 text-primary" : "text-[var(--brand-orange)]",
      )}
      style={
        confirmed
          ? undefined
          : { backgroundColor: "color-mix(in oklab, var(--brand-orange) 14%, transparent)" }
      }
    >
      {confirmed ? (
        <CircleCheck className="size-4" aria-hidden="true" />
      ) : (
        <span className="relative flex size-2" aria-hidden="true">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60 motion-reduce:animate-none" />
          <span className="relative inline-flex size-2 rounded-full bg-current" />
        </span>
      )}
      {confirmed ? t.report.send.statusConfirmed : t.report.send.statusWaiting}
    </span>
  );
}

/** Semnul din mijloc: plicul care așteaptă, cu unde care pleacă din el, apoi bifa. */
function ProofMark({ confirmed }: { confirmed: boolean }) {
  if (confirmed) {
    return (
      <span className="bg-primary text-primary-foreground animate-in fade-in zoom-in-50 flex size-14 shrink-0 items-center justify-center rounded-full duration-300 motion-reduce:animate-none">
        <Check className="size-7" strokeWidth={2.5} aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="relative flex size-14 shrink-0 items-center justify-center text-[var(--brand-orange)]">
      <span
        className="absolute inset-0 animate-ping rounded-full bg-current opacity-20 [animation-duration:2s] motion-reduce:hidden"
        aria-hidden="true"
      />
      <span
        className="relative flex size-14 items-center justify-center rounded-full"
        style={{ backgroundColor: "color-mix(in oklab, var(--brand-orange) 16%, transparent)" }}
      >
        <Mail className="size-6" aria-hidden="true" />
      </span>
    </span>
  );
}

/**
 * Avertismentul despre adresa din Bcc: fără ea copia nu ne ajunge și sesizarea
 * nu se confirmă. Butonul de info arată, pe un email de exemplu, unde e adresa.
 */
function BccWarning() {
  return (
    <div
      role="note"
      className="flex gap-3 rounded-2xl border border-[var(--brand-orange)]/30 bg-[var(--brand-orange)]/8 p-4"
    >
      <TriangleAlert
        className="mt-0.5 size-5 shrink-0 text-[var(--brand-orange)]"
        aria-hidden="true"
      />
      <p className="min-w-0 flex-1 text-sm leading-relaxed">
        <strong className="font-semibold">{t.report.send.bccWarnTitle} </strong>
        {t.report.send.bccWarn}
      </p>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="-my-1.5 -mr-1.5 shrink-0 text-[var(--brand-orange)]"
            aria-label={t.report.send.bccExample}
          >
            <Info aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-[min(23rem,calc(100vw-2rem))] gap-3 p-3">
          <p className="text-sm font-medium">{t.report.send.bccExampleTitle}</p>
          {/* Un email de exemplu, desenat în pagină: adresele nu sunt ale nimănui. */}
          <div
            aria-hidden="true"
            className="flex flex-col gap-2 rounded-lg bg-white p-3 text-[13px] text-neutral-800 shadow-sm"
          >
            <p className="border-b border-neutral-200 pb-2 font-medium text-neutral-600">
              {t.report.send.bccExampleSubject}
            </p>
            <MockRecipient label="Către" address={t.report.send.bccExampleTo} />
            <MockRecipient label="Bcc" address="sesizare-xx-xxxxxxxx@openbrasov.ro" marked />
          </div>
          <p className="text-muted-foreground text-xs leading-snug">
            {t.report.send.bccExampleNote}
          </p>
        </PopoverContent>
      </Popover>
    </div>
  );
}

/** Un destinatar din emailul de exemplu; cel marcat e subliniat cu roșu. */
function MockRecipient({
  label,
  address,
  marked = false,
}: {
  label: string;
  address: string;
  marked?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-9 shrink-0 text-neutral-500">{label}</span>
      <span className="flex min-w-0 items-center gap-1.5 rounded-full border border-neutral-300 py-0.5 pr-2.5 pl-0.5">
        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-sky-200 text-sky-700">
          <User className="size-3" />
        </span>
        <span
          className={cn(
            "truncate",
            marked &&
              "font-semibold underline decoration-[#ff1f1f] decoration-[3px] underline-offset-[5px]",
          )}
        >
          {address}
        </span>
      </span>
    </div>
  );
}

/**
 * Ecranul de trimitere: emailul e deja deschis în aplicația aleasă. Doar copia
 * din BCC confirmă sesizarea; ecranul întreabă serverul din câteva în câteva
 * secunde și trece singur pe „Confirmată”. Până atunci omul poate redeschide
 * emailul, copia de mână sau renunța. Înapoi nu se mai poate: sesizarea are
 * deja ID-ul ei.
 */
export function SendScreen({
  category,
  email,
  sent,
  via,
  aiWritten,
  onConfirmed,
  onRated,
  onRestart,
}: {
  category: ReportCategory;
  email: ReportEmail;
  sent: SentReport;
  via: SendChoice | null;
  /** Textul e scris de AI: doar atunci cerem o notă pentru el. */
  aiWritten: boolean;
  onConfirmed: () => void;
  onRated: (rating: number) => void;
  /** Anulată sau gata: o sesizare nouă, de la capăt. */
  onRestart: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const manual = via === "manual";
  const confirmed = sent.confirmed;
  const toPrimaria = CATEGORY_ROUTES[category].to.includes("primaria");

  const call = (path: string) =>
    fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference: sent.reference, token: sent.token }),
    })
      .then((response) => (response.ok ? response.json() : null))
      .catch(() => null) as Promise<{ ok?: boolean; sent?: boolean } | null>;

  const onConfirmedRef = useRef(onConfirmed);
  useEffect(() => {
    onConfirmedRef.current = onConfirmed;
  });
  useEffect(() => {
    if (confirmed) return;
    let live = true;
    const tick = setInterval(() => setSeconds((value) => value + 1), 1000);
    // ponytail: o întrebare la 4 secunde, cât fila e la vedere; Realtime dacă devin multe.
    const poll = setInterval(() => {
      if (document.hidden) return;
      void call("/api/sesizare/stare").then((answer) => {
        if (live && answer?.sent) onConfirmedRef.current();
      });
    }, POLL_MS);
    return () => {
      live = false;
      clearInterval(tick);
      clearInterval(poll);
    };
    // `call` folosește doar ID-ul și dovada, deja în dependențe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmed, sent.reference, sent.token]);

  const cancel = async () => {
    setBusy(true);
    setError(null);
    const answer = await call("/api/sesizare/anulare");
    setBusy(false);
    if (!answer?.ok) {
      setError(t.report.send.undoFailed);
      return;
    }
    onRestart();
  };

  // Textul lung nu încape în linkul spre aplicația de mail: îl copiem în același click.
  const appLink = appMailLink(email, t.report.send.pasteNote);
  const copyForApp = () =>
    void copyText(email.body).then(
      () => toast.success(t.report.send.pasteHint, { duration: 10_000 }),
      () => toast.error(t.report.send.copyFailed),
    );

  const copies = (
    <div className="flex flex-col gap-2">
      <p className="text-muted-foreground text-sm">{t.report.send.copyLead}</p>
      <div className="flex flex-wrap gap-2">
        <CopyButton label={t.report.send.copyTo} value={email.to.join(", ")} />
        <CopyButton
          label={t.report.send.copyBcc}
          value={email.bcc.join(", ")}
          copiedLabel={t.report.send.copiedBcc}
        />
        <CopyButton label={t.report.send.copySubject} value={email.subject} />
        <CopyButton label={t.report.send.copyBody} value={email.body} />
      </div>
    </div>
  );

  return (
    <>
      <div className="flex flex-col gap-5">
        <section
          className={cn(
            "grid overflow-hidden rounded-3xl border transition-colors md:grid-cols-[minmax(0,1fr)_16rem]",
            confirmed ? "border-primary/30 bg-primary/5" : "border-border bg-card",
          )}
        >
          <div className="flex flex-col items-center gap-3 p-5 text-center sm:flex-row sm:items-start sm:gap-5 sm:p-6 sm:text-left">
            <ProofMark confirmed={confirmed} />
            <div className="flex min-w-0 flex-col items-center gap-2 sm:items-start">
              <div role="status" aria-live="polite">
                <StatusBadge confirmed={confirmed} />
              </div>
              <h1 className="font-heading text-2xl font-bold text-balance sm:text-3xl">
                {confirmed
                  ? t.report.send.doneTitle
                  : manual
                    ? t.report.send.manualTitle
                    : t.report.send.sentTitle}
              </h1>
              <p className="text-muted-foreground max-w-prose leading-relaxed text-pretty">
                {confirmed
                  ? t.report.send.doneBody
                  : manual
                    ? t.report.send.manualBody
                    : t.report.send.sentBody}
              </p>
            </div>
          </div>

          <div className="border-border flex flex-col items-center justify-center gap-4 border-t p-5 text-center sm:items-start sm:p-6 sm:text-left md:border-t-0 md:border-l">
            {!confirmed && (
              <div className="flex w-full flex-col items-center gap-2 sm:items-start">
                <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
                  <Clock className="size-4" aria-hidden="true" />
                  {t.report.send.waitTime}
                </p>
                <p className="font-heading text-3xl font-bold tabular-nums">{elapsed(seconds)}</p>
                <div
                  className="bg-muted relative h-1.5 w-full overflow-hidden rounded-full"
                  aria-hidden="true"
                >
                  <span
                    className="animate-wait-slide absolute inset-y-0 left-0 w-2/5 rounded-full motion-reduce:w-full motion-reduce:animate-none motion-reduce:opacity-40"
                    style={{
                      backgroundImage:
                        "linear-gradient(90deg, transparent, var(--brand-orange), transparent)",
                    }}
                  />
                </div>
              </div>
            )}
            <p className="flex flex-col gap-0.5">
              <span className="text-muted-foreground text-sm">{t.report.send.referenceLabel}</span>
              <span className="font-heading text-2xl font-bold tabular-nums">{sent.reference}</span>
            </p>
          </div>
        </section>

        <div className="flex min-w-0 flex-col gap-5">
          {!confirmed && <BccWarning />}

          {confirmed ? (
            <SharePanel category={category} sent={sent} />
          ) : (
            <div className="grid gap-5 lg:grid-cols-2">
              {manual && copies}

              <div className="flex flex-col gap-2">
                <p className="text-muted-foreground text-sm">{t.report.send.openAgain}</p>
                <div className="flex flex-wrap gap-2">
                  {MAIL_APPS.map((app) => (
                    <Button key={app} asChild variant="outline">
                      <a
                        href={app === "app" ? appLink.href : mailLink(app, email)}
                        target={app === "app" ? undefined : "_blank"}
                        rel="noopener noreferrer"
                        onClick={app === "app" && !appLink.full ? copyForApp : undefined}
                      >
                        <AppMark app={app} />
                        {t.report.send.apps[app]}
                      </a>
                    </Button>
                  ))}
                </div>
              </div>
              {!manual && copies}
            </div>
          )}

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

          {!confirmed && (
            <p className="text-muted-foreground text-sm">{t.report.send.expireNote}</p>
          )}

          {aiWritten && <AiRating sent={sent} onRated={onRated} />}

          {asking && !confirmed && (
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
                  disabled={busy}
                  onClick={() => void cancel()}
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
      </div>

      <Actions>
        {confirmed ? (
          <>
            <Button variant="outline" size="xl" className="text-sm" onClick={onRestart}>
              <Plus aria-hidden="true" />
              {t.report.send.doneNew}
            </Button>
            <Button asChild size="xl" className="flex-1 text-sm sm:ml-auto sm:flex-none">
              <Link href="/harta">
                <MapIcon aria-hidden="true" />
                {t.report.send.doneMap}
              </Link>
            </Button>
          </>
        ) : (
          <Button
            variant="outline"
            size="xl"
            className="text-sm"
            disabled={busy}
            onClick={() => setAsking(true)}
          >
            <X aria-hidden="true" />
            {t.report.send.cancel}
          </Button>
        )}
      </Actions>
    </>
  );
}

/**
 * Sesizarea dată mai departe: Facebook, WhatsApp, meniul de partajare al
 * telefonului și linkul copiat. Linkul deschide pagina publică a sesizării, cu
 * un card de previzualizare făcut din poza ei. Fără cont, linkul e singurul drum
 * înapoi la sesizare, așa că îl spunem pe față.
 */
function SharePanel({ category, sent }: { category: ReportCategory; sent: SentReport }) {
  const id = useId();
  const share = t.report.send.share;
  const [url] = useState(() =>
    typeof window === "undefined" ? "" : `${window.location.origin}/sesizare/${sent.reference}`,
  );
  const [native] = useState(
    () => typeof navigator !== "undefined" && typeof navigator.share === "function",
  );
  const [account, setAccount] = useState<"guest" | "linked" | null>(null);
  useEffect(() => {
    void createClient()
      .auth.getSession()
      .then(({ data }) => setAccount(data.session ? "linked" : "guest"));
  }, []);

  const text = share.text
    .replace("{category}", categoryLabel(category))
    .replace("{address}", sent.address);
  const enc = encodeURIComponent;
  const links = [
    { app: "facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}` },
    { app: "whatsapp", href: `https://wa.me/?text=${enc(`${text} ${url}`)}` },
  ] as const;

  return (
    <section
      aria-labelledby={`${id}-share`}
      className="border-border bg-card flex flex-col gap-4 rounded-3xl border p-5 sm:p-6"
    >
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-share`} className="font-heading text-xl font-bold">
          {share.title}
        </h2>
        <p className="text-muted-foreground text-pretty">{share.body}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {links.map(({ app, href }) => (
          <Button key={app} asChild variant="outline">
            <a href={href} target="_blank" rel="noopener noreferrer">
              <AppMark app={app} />
              {share[app]}
            </a>
          </Button>
        ))}
        {native && (
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              void navigator.share({ title: share.title, text, url }).catch(() => undefined)
            }
          >
            <Share2 aria-hidden="true" />
            {share.more}
          </Button>
        )}
        <CopyButton label={share.copy} value={url} copiedLabel={share.copied} size="default" />
      </div>
      {account === "linked" && (
        <p className="border-border text-muted-foreground flex items-center gap-2 border-t pt-4 text-sm">
          <CircleCheck className="text-primary size-4 shrink-0" aria-hidden="true" />
          {share.linked}
        </p>
      )}
      {account === "guest" && (
        <div className="border-border flex flex-col gap-3 border-t pt-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2">
            <Bookmark className="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>{share.guestTitle} </strong>
              <span className="text-muted-foreground">{share.guestBody}</span>
            </span>
          </p>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="shrink-0 self-start sm:self-center"
          >
            <Link href={SIGN_IN} onClick={keepConfirmedOnce}>
              {share.guestCta}
            </Link>
          </Button>
        </div>
      )}
    </section>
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

function CopyButton({
  label,
  value,
  copiedLabel = t.report.send.copied,
  size = "sm",
}: {
  label: string;
  value: string;
  size?: "sm" | "default";
  /** Ce scrie butonul 2 secunde după copiere. */
  copiedLabel?: string;
}) {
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
      size={size}
      onClick={() =>
        void copyText(value).then(
          () => setCopied(true),
          () => toast.error(t.report.send.copyFailed),
        )
      }
    >
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      <span aria-live="polite">{copied ? copiedLabel : label}</span>
    </Button>
  );
}
