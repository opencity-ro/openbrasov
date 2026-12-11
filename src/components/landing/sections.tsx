import { ArrowRight, Check, Search } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { HeroMap } from "@/components/landing/hero-map";
import { Reveal } from "@/components/landing/reveal";
import { reportIconUrl } from "@/components/map/report-icons";
import { PIN_HEIGHT, PIN_OUTLINE, PIN_SVG_PATH, PIN_WIDTH } from "@/components/map/report-pins";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/messages";
import {
  categoryColor,
  categoryLabel,
  REPORT_STATUSES,
  statusColor,
  statusLabel,
  type ReportCategory,
  type ReportStatus,
} from "@/lib/reports/categories";
import type { PublicReport } from "@/lib/reports/public";

/**
 * Secțiunile paginii de pornire.
 *
 * Capul paginii e produsul însuși: harta cu sesizările adevărate, filtrul pe
 * stări și fișa unei sesizări. Sub el, drumul unei sesizări și semnele prin care
 * se vede pe hartă unde a ajuns, apoi cuprinsul categoriilor.
 *
 * Nimic nu se mișcă la derulare în afară de intrarea blocurilor.
 */

/** Domeniile cuprinsului, în ordinea în care se gândește omul la oraș. */
const DOMAINS: { key: keyof typeof t.home.categoryGroups; items: ReportCategory[] }[] = [
  {
    key: "road",
    items: [
      "pothole",
      "sidewalk",
      "snow_ice",
      "roadworks",
      "crosswalk_marking",
      "road_marking",
      "traffic_light",
      "signage",
      "speed_bump_request",
      "public_transport",
      "accessibility",
    ],
  },
  {
    key: "parking",
    items: [
      "illegal_parking_road",
      "illegal_parking_sidewalk",
      "bollards",
      "illegal_scooter_parking",
      "abandoned_vehicle",
    ],
  },
  {
    key: "clean",
    items: [
      "illegal_dumping",
      "waste_collection",
      "unsanitary_land",
      "air_quality",
      "noise",
      "green_space",
      "park",
    ],
  },
  {
    key: "order",
    items: [
      "vandalism",
      "illegal_construction",
      "public_space_occupation",
      "illegal_street_vending",
      "commercial_space",
      "unsafe_building",
      "heritage",
    ],
  },
  { key: "animals", items: ["stray_animal", "wildlife", "rodents", "insects"] },
  { key: "utilities", items: ["street_lighting", "water_or_heating", "other"] },
];

const H2 = "font-display text-3xl leading-[1.08] font-bold tracking-[-0.02em] sm:text-[2.75rem]";

export function Masthead({ reports }: { reports: Promise<PublicReport[]> }) {
  return (
    <section className="relative isolate overflow-hidden">
      {/*
       * Textul stă primul în pagină și în ordinea de citire. Pe ecran lat harta
       * urcă în spatele lui, pe toată secțiunea; pe telefon rămâne dedesubt, ca
       * bloc de sine stătător.
       */}
      <div className="pointer-events-none relative z-10 mx-auto flex max-w-6xl flex-col justify-center px-4 pt-10 pb-12 sm:px-6 lg:min-h-[33rem] lg:justify-start lg:pt-14 lg:pb-32">
        <Reveal trigger="load" className="pointer-events-auto max-w-xl">
          <h1 className="font-display text-[2.75rem] leading-[1.02] font-extrabold tracking-[-0.025em] text-balance sm:text-6xl lg:text-[4.5rem]">
            {t.home.title}
          </h1>

          <p className="text-muted-foreground mt-6 max-w-md text-lg leading-relaxed">
            {t.home.subtitle}
          </p>

          <div className="mt-9 flex flex-wrap gap-3">
            <Button asChild size="xl">
              <Link href="/harta">
                {t.home.ctaMap}
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Button size="xl" variant="outline" disabled aria-disabled="true">
              {t.home.ctaReport}
              <span className="bg-pending text-pending-foreground rounded-full px-2 py-0.5 text-xs font-semibold">
                {t.home.ctaReportSoon}
              </span>
            </Button>
          </div>
        </Reveal>
      </div>

      <HeroMap reports={reports} />
    </section>
  );
}

/** Un pin desenat plat, cu starea lui, pentru legenda de sub erou. */
function StatePin({ status }: { status: ReportStatus }) {
  const resolved = status === "resolved";
  return (
    <span className="relative block shrink-0" style={{ width: PIN_WIDTH, height: PIN_HEIGHT }}>
      <svg
        viewBox={`0 0 ${PIN_WIDTH} ${PIN_HEIGHT}`}
        className="absolute inset-0 size-full drop-shadow-md"
        aria-hidden="true"
      >
        <path d={PIN_SVG_PATH} fill="#ffffff" stroke={PIN_OUTLINE} strokeWidth="1" />
        <circle cx="25" cy="24" r="17.5" fill={resolved ? "#bbf7d0" : categoryColor.pothole} />
      </svg>
      {resolved ? (
        <Check
          aria-hidden="true"
          className="absolute top-[24px] left-1/2 size-6 -translate-x-1/2 -translate-y-1/2 text-[#15803d]"
          strokeWidth={3.5}
        />
      ) : (
        <Image
          src={reportIconUrl("pothole")}
          alt=""
          width={28}
          height={28}
          className="absolute top-[24px] left-1/2 size-7 -translate-x-1/2 -translate-y-1/2"
        />
      )}
      {(status === "in_progress" || status === "escalated") && (
        <span
          aria-hidden="true"
          className="absolute top-0 left-[30px] flex size-[18px] items-center justify-center rounded-full text-white ring-2 ring-white"
          style={{ backgroundColor: statusColor[status] }}
        >
          {status === "in_progress" ? (
            <Search className="size-2.5" strokeWidth={3.2} />
          ) : (
            <span className="text-[11px] leading-none font-bold">!</span>
          )}
        </span>
      )}
    </span>
  );
}

/**
 * Fundalul unei secțiuni: o textură legată de hartă, o pată de lumină în culoarea
 * mărcii și granulație fină. Totul din CSS, fără imagini.
 */
function Backdrop({ variant }: { variant: "grid" | "contour" }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {variant === "grid" ? (
        <>
          <div className="backdrop-grid absolute inset-0" />
          <div className="absolute -top-64 -right-40 size-[46rem] bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--primary),transparent_82%),transparent)]" />
        </>
      ) : (
        <>
          <div className="backdrop-contour absolute inset-0" />
          <div className="absolute -bottom-72 -left-48 size-[48rem] bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--accent),transparent_88%),transparent)]" />
        </>
      )}
      <div className="backdrop-grain absolute inset-0" />
    </div>
  );
}

export function Journey() {
  return (
    <section className="border-border bg-card relative isolate overflow-hidden border-y">
      <Backdrop variant="grid" />
      <div className="mx-auto grid max-w-6xl gap-14 px-4 py-20 sm:px-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-20 lg:py-20">
        <div>
          <Reveal>
            <h2 className={H2}>{t.home.stepsTitle}</h2>
          </Reveal>
          {/* Numerele rămân: aici ordinea chiar e conținutul. Linia le leagă într-un drum. */}
          <ol className="mt-10">
            {t.home.steps.map((step, index) => (
              <Reveal key={step.title} delay={index * 0.06}>
                <li className="relative grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-5 pb-9">
                  {index < t.home.steps.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="bg-border absolute top-12 bottom-1 left-[1.375rem] w-px -translate-x-1/2"
                    />
                  )}
                  <span className="font-display border-primary/35 bg-primary/10 text-primary flex size-11 items-center justify-center rounded-full border text-lg font-bold tabular-nums">
                    {index + 1}
                  </span>
                  <div className="pt-1.5">
                    <h3 className="text-xl leading-tight font-semibold">{step.title}</h3>
                    <p className="text-muted-foreground mt-1.5 max-w-md leading-relaxed text-pretty">
                      {step.body}
                    </p>
                  </div>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>

        {/*
         * Semnele de pe hartă, în cele patru stări. Sunt chiar pinurile produsului,
         * cu aceeași cale și aceleași insigne, deci cine le-a văzut aici le
         * recunoaște pe hartă.
         */}
        <Reveal delay={0.1}>
          <div className="border-border bg-background/70 rounded-2xl border p-6 shadow-sm backdrop-blur-sm sm:p-7">
            <h3 className="text-lg font-semibold">{t.home.statesTitle}</h3>
            <ul className="divide-border mt-2 divide-y">
              {REPORT_STATUSES.map((status) => (
                <li key={status} className="flex items-center gap-4 py-4 last:pb-0">
                  <StatePin status={status} />
                  <div>
                    <p className="font-semibold">{statusLabel(status)}</p>
                    <p className="text-muted-foreground mt-0.5 text-sm leading-snug">
                      {t.home.states[status]}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function CategoryIndex() {
  return (
    <section className="relative isolate overflow-hidden">
      <Backdrop variant="contour" />
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
        <Reveal>
          <h2 className={H2}>{t.home.indexTitle}</h2>
          <p className="text-muted-foreground mt-4 max-w-xl text-lg leading-relaxed">
            {t.home.indexBody}
          </p>
        </Reveal>

        <div className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {DOMAINS.map((domain, index) => (
            <Reveal key={domain.key} delay={(index % 3) * 0.05}>
              <section>
                <h3 className="border-border flex items-baseline justify-between border-b pb-2.5 font-semibold">
                  {t.home.categoryGroups[domain.key]}
                  <span className="text-muted-foreground text-sm font-normal tabular-nums">
                    {domain.items.length}
                  </span>
                </h3>
                <ul className="mt-2">
                  {domain.items.map((category) => (
                    <li key={category}>
                      <Link
                        href={`/harta?categorie=${category}`}
                        className="group hover:bg-muted focus-visible:ring-ring/50 -mx-2 flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors focus-visible:ring-3 focus-visible:outline-none"
                      >
                        <span
                          className="flex size-7 shrink-0 items-center justify-center rounded-md transition-transform duration-200 group-hover:scale-110"
                          style={{
                            backgroundColor: `color-mix(in oklch, ${categoryColor[category]}, transparent 84%)`,
                          }}
                        >
                          <Image src={reportIconUrl(category)} alt="" width={18} height={18} />
                        </span>
                        <span className="text-[0.9375rem]">{categoryLabel(category)}</span>
                        <ArrowRight
                          aria-hidden="true"
                          className="text-muted-foreground ml-auto size-4 -translate-x-1 opacity-0 transition duration-200 group-hover:translate-x-0 group-hover:opacity-100"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
