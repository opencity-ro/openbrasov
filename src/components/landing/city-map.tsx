"use client";

import { Search } from "lucide-react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useCallback } from "react";

import { RESOLVED_BADGE, reportIconUrl } from "@/components/map/report-icons";
import {
  PIN_DISC_RADIUS,
  PIN_HEAD_CENTRE,
  PIN_HEIGHT,
  PIN_ICON_SIZE,
  PIN_OUTLINE,
  PIN_SVG_PATH,
  PIN_TIP_Y,
  PIN_WIDTH,
} from "@/components/map/report-pins";
import {
  categoryColor,
  categoryLabel,
  pinColor,
  statusColor,
  type ReportCategory,
  type ReportStatus,
} from "@/lib/reports/categories";
import { cn } from "@/lib/utils";

import {
  CITY_BUILDINGS,
  CITY_GREEN,
  CITY_MAJOR_ROADS,
  CITY_MINOR_ROADS,
  CITY_STREETS,
  CITY_TILES,
  CITY_VIEW_BOX,
  CITY_VIEW_HEIGHT,
  CITY_VIEW_WIDTH,
  CITY_WATER,
  CITY_WATERWAY,
} from "./city-map-data";

/**
 * Harta orașului, desenată și înclinată.
 *
 * Geometria vine din chiar dalele vectoriale ale hărții noastre, coborâte într-un
 * fișier de contururi cu `pnpm map:city`: e Brașovul adevărat, cu străzile, apele,
 * pădurea și clădirile lui, fără nicio cerere de rețea și fără bibliotecă de hărți.
 *
 * Planul stă culcat sub un unghi, iar semnele se ridică perpendicular pe el, cu
 * umbra lăsată pe asfalt. Semnele sunt elemente adevărate, nu desen: se pot ținti
 * cu mouse-ul, cu degetul și cu tastatura.
 */

/** Cât de culcat stă planul. Mai mult și străzile din fund se strâng într-o dungă. */
const TILT = 40;

/** Rotirea orașului în plan. */
const SPIN = -8;

/** Cât se înclină planul după cursor. Atât cât să pară viu, nu cât să fugă. */
const SWAY = 3;

/** Cât de mare se desenează pinul în pagină, față de cutia lui de pe hartă. */
const PIN_SCALE = 0.96;

/**
 * Cât depășește planul cadrul, în procente din el. Înclinat, planul se îngustează
 * spre fund; fără rezerva asta, colțurile de sus ale cadrului ar rămâne goale.
 */
const OVERSCAN = { width: 124, height: 148 };

export type CityMarker = {
  id: string;
  /** Poziția pe desen, în procente din lățimea și înălțimea lui. */
  left: number;
  top: number;
  category: ReportCategory;
  /** Starea sesizării. `null` înseamnă semn de decor, fără sesizare în spate. */
  status: ReportStatus | null;
  /** Sesizare nouă: poartă pulsul, ca pe hartă. */
  recent?: boolean;
};

/**
 * Un punct real, proiectat pe desen.
 *
 * Desenul e făcut dintr-un bloc știut de dale, deci proiecția e exactă: o
 * sesizare cade pe strada ei, nu pe aproape. Întoarce `null` pentru ce e în afara
 * cadrului desenat.
 */
export function projectToCity(
  latitude: number,
  longitude: number,
): { left: number; top: number } | null {
  const scale = 2 ** CITY_TILES.zoom;
  const worldX = ((longitude + 180) / 360) * scale;
  const sin = Math.sin((latitude * Math.PI) / 180);
  const worldY = (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale;

  const left = ((worldX - CITY_TILES.x) / CITY_TILES.cols) * 100;
  const top = ((worldY - CITY_TILES.y) / CITY_TILES.rows) * 100;
  if (left < 1 || left > 99 || top < 1 || top > 99) return null;
  return { left, top };
}

type CityMapProps = {
  markers: CityMarker[];
  className?: string;
  selectedId?: string | null;
  /** Apăsarea pe o sesizare. Semnele de decor duc direct la categoria lor. */
  onSelect?: (id: string) => void;
  /** Semnele care se retrag, de pildă când un filtru le lasă pe dinafară. */
  isDimmed?: (marker: CityMarker) => boolean;
  /**
   * Cât din stânga desenului rămâne fără semne pe ecran lat, în procente. Acolo
   * stă textul paginii, iar un semn sub un titlu nu se poate nici citi, nici apăsa.
   */
  clearColumn?: number;
};

export function CityMap({
  markers,
  className,
  selectedId = null,
  onSelect,
  isDimmed,
  clearColumn = 0,
}: CityMapProps) {
  const reduce = useReducedMotion();

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const spring = { stiffness: 90, damping: 22, mass: 0.6 };
  const swayZ = useSpring(useTransform(pointerX, [-1, 1], [-SWAY, SWAY]), spring);
  const swayX = useSpring(useTransform(pointerY, [-1, 1], [SWAY, -SWAY]), spring);
  const rotateZ = useTransform(swayZ, (value) => `${SPIN + (reduce ? 0 : value)}deg`);
  const rotateX = useTransform(swayX, (value) => `${TILT + (reduce ? 0 : value)}deg`);

  const follow = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (reduce || event.pointerType !== "mouse") return;
      const box = event.currentTarget.getBoundingClientRect();
      pointerX.set(((event.clientX - box.left) / box.width) * 2 - 1);
      pointerY.set(((event.clientY - box.top) / box.height) * 2 - 1);
    },
    [pointerX, pointerY, reduce],
  );

  return (
    <div
      onPointerMove={follow}
      onPointerLeave={() => {
        pointerX.set(0);
        pointerY.set(0);
      }}
      className={cn(
        "[container-type:size] relative h-full overflow-hidden bg-[var(--map-canvas)] [perspective-origin:50%_28%] [perspective:1600px]",
        className,
      )}
    >
      {/*
       * Două straturi, nu unul: rotirea în plan stă afară, înclinarea stă înăuntru.
       * Pe același element, motorul de animație le-ar compune în ordinea greșită,
       * iar contra-rotația semnului n-ar mai anula înclinarea.
       */}
      <motion.div
        style={{ rotateZ, "--plane-z": rotateZ } as never}
        className="absolute inset-0 [transform-style:preserve-3d]"
      >
        {/*
         * Planul are exact raportul desenului și e destul de mare cât să acopere
         * cadrul și după înclinare. Fiindcă nu se decupează nimic din desen, un
         * procent de pe plan e același procent de pe hartă, deci semnele cad fix
         * pe locul lor.
         */}
        <motion.div
          style={{
            rotateX,
            x: "-50%",
            y: "-50%",
            width: `max(${OVERSCAN.width}cqw, ${(OVERSCAN.height * CITY_VIEW_WIDTH) / CITY_VIEW_HEIGHT}cqh)`,
            aspectRatio: `${CITY_VIEW_WIDTH} / ${CITY_VIEW_HEIGHT}`,
          }}
          className="absolute top-[32%] left-1/2 [transform-style:preserve-3d]"
        >
          <svg
            viewBox={CITY_VIEW_BOX}
            role="img"
            aria-label="Harta Brașovului"
            className="absolute inset-0 size-full"
          >
            <rect width={CITY_VIEW_WIDTH} height={CITY_VIEW_HEIGHT} fill="var(--map-canvas)" />
            <path d={CITY_GREEN} fill="var(--map-green)" fillRule="evenodd" />
            <path d={CITY_WATER} fill="var(--map-water)" fillRule="evenodd" />
            <path
              d={CITY_WATERWAY}
              fill="none"
              stroke="var(--map-water)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d={CITY_STREETS}
              fill="none"
              stroke="var(--map-street)"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={CITY_MINOR_ROADS}
              fill="none"
              stroke="var(--map-road)"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={CITY_MAJOR_ROADS}
              fill="none"
              stroke="var(--map-major)"
              strokeWidth="3.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Peretele, apoi acoperișul ridicat peste el: banda dintre ele e înălțimea. */}
            <path d={CITY_BUILDINGS} fill="var(--map-building-wall)" fillRule="evenodd" />
            <g transform="translate(0 -5)">
              <path
                d={CITY_BUILDINGS}
                fill="var(--map-building)"
                stroke="var(--map-building-edge)"
                strokeWidth="0.5"
                fillRule="evenodd"
              />
            </g>
          </svg>

          {markers.map((marker, index) => (
            <Pin
              key={marker.id}
              marker={marker}
              index={index}
              selected={marker.id === selectedId}
              dimmed={isDimmed?.(marker) ?? false}
              hiddenOnWide={marker.left < clearColumn}
              pulse={Boolean(marker.recent) && !reduce}
              onSelect={onSelect}
            />
          ))}
        </motion.div>
      </motion.div>
    </div>
  );
}

function Pin({
  marker,
  index,
  selected,
  dimmed,
  hiddenOnWide,
  pulse,
  onSelect,
}: {
  marker: CityMarker;
  index: number;
  selected: boolean;
  dimmed: boolean;
  hiddenOnWide: boolean;
  pulse: boolean;
  onSelect?: (id: string) => void;
}) {
  const { category, status } = marker;
  const resolved = status === "resolved";
  const color = status ? pinColor(category, status) : categoryColor[category];
  const label = categoryLabel(category);

  const style = {
    left: `${marker.left}%`,
    top: `${marker.top}%`,
    "--pin-delay": `${Math.min(index, 30) * 40}ms`,
    "--pin-tilt": `${TILT}deg`,
    "--pin-height": selected ? "34px" : undefined,
    zIndex: selected ? 40 : 10 + Math.round(marker.top / 3),
  } as React.CSSProperties;

  const className = cn(
    "city-pin group absolute block [transform-style:preserve-3d] focus-visible:outline-none",
    hiddenOnWide && "lg:hidden",
    dimmed && "pointer-events-none",
  );

  const body = (
    <>
      {/*
       * Zona care prinde mouse-ul. Stă pe loc și acoperă și locul în care urcă
       * semnul: dacă ar urca odată cu el, vârful ar fugi de sub cursor, semnul ar
       * coborî la loc sub el și s-ar ridica iar, la nesfârșit.
       */}
      <span
        aria-hidden="true"
        className="city-pin-hit absolute top-0 left-0 block"
        style={{ width: PIN_WIDTH * PIN_SCALE + 12, height: PIN_HEIGHT * PIN_SCALE + 30 }}
      />

      {/*
       * Umbra, în trei straturi culcate pe asfalt: un halou de contact (doar pe
       * tema închisă, unde negrul nu se vede), o baltă lată și moale, și un miez
       * strâns sub vârf. Decalate spre dreapta-jos, fiindcă lumina vine din
       * stânga-sus.
       */}
      <span
        aria-hidden="true"
        className={cn(
          "city-pin-shadow pointer-events-none absolute top-0 left-0 block h-[22px] w-[54px] rounded-[50%] blur-[9px] transition-opacity duration-200",
          dimmed && "opacity-0",
        )}
        style={{ background: "var(--map-pin-glow)", transform: "translate(-50%, -50%)" }}
      />
      <span
        aria-hidden="true"
        className={cn(
          "city-pin-shadow pointer-events-none absolute top-0 left-0 block h-[13px] w-[38px] rounded-[50%] blur-[6px] transition-opacity duration-200",
          dimmed && "opacity-0",
        )}
        style={{ background: "var(--map-pin-shadow)", transform: "translate(-44%, -46%)" }}
      />
      <span
        aria-hidden="true"
        className={cn(
          "city-pin-shadow pointer-events-none absolute top-0 left-0 block h-[6px] w-[15px] rounded-[50%] blur-[2px] transition-opacity duration-200",
          dimmed && "opacity-0",
        )}
        style={{ background: "var(--map-pin-shadow-core)", transform: "translate(-46%, -48%)" }}
      />

      <span
        className="city-pin-body pointer-events-none relative block"
        style={{
          width: PIN_WIDTH * PIN_SCALE,
          height: PIN_HEIGHT * PIN_SCALE,
          transformOrigin: `50% ${(PIN_TIP_Y / PIN_HEIGHT) * 100}%`,
        }}
      >
        {pulse && !dimmed && (
          <span
            aria-hidden="true"
            className="city-pin-pulse absolute rounded-full"
            style={{
              backgroundColor: color,
              width: PIN_DISC_RADIUS * 2 * PIN_SCALE,
              height: PIN_DISC_RADIUS * 2 * PIN_SCALE,
              left: `${(PIN_HEAD_CENTRE.x / PIN_WIDTH) * 100}%`,
              top: `${(PIN_HEAD_CENTRE.y / PIN_HEIGHT) * 100}%`,
            }}
          />
        )}

        {/* Numele categoriei se ridică din semn, sub mouse sau sub focus. */}
        <span className="border-border bg-popover text-popover-foreground pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 block w-max max-w-[12rem] -translate-x-1/2 translate-y-1.5 rounded-lg border px-3 py-1.5 text-center text-xs leading-tight font-semibold opacity-0 shadow-xl transition duration-200 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
          {label}
        </span>

        {/*
         * Pinul întreg, cu aceeași cale ca pe hartă: corp alb conturat, disc
         * colorat, icoana categoriei, iar la sesizările rezolvate bifa mare.
         */}
        <span
          className={cn(
            "city-pin-head relative block size-full origin-bottom group-hover:scale-110",
            dimmed && "opacity-25 saturate-0",
          )}
        >
          <svg
            viewBox={`0 0 ${PIN_WIDTH} ${PIN_HEIGHT}`}
            className="absolute inset-0 size-full"
            aria-hidden="true"
          >
            <path d={PIN_SVG_PATH} fill="#ffffff" stroke={PIN_OUTLINE} strokeWidth="1" />
            <circle
              cx={PIN_HEAD_CENTRE.x}
              cy={PIN_HEAD_CENTRE.y}
              r={PIN_DISC_RADIUS}
              fill={color}
            />
          </svg>
          <Image
            src={reportIconUrl(resolved ? RESOLVED_BADGE : category)}
            alt=""
            width={Math.round(PIN_ICON_SIZE)}
            height={Math.round(PIN_ICON_SIZE)}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${(PIN_HEAD_CENTRE.x / PIN_WIDTH) * 100}%`,
              top: `${(PIN_HEAD_CENTRE.y / PIN_HEIGHT) * 100}%`,
              width: PIN_ICON_SIZE * PIN_SCALE,
              height: PIN_ICON_SIZE * PIN_SCALE,
            }}
          />

          {/* Insigna de stare, sus-dreapta, ca pe hartă: lupa și semnul exclamării. */}
          {(status === "in_progress" || status === "escalated") && (
            <span
              aria-hidden="true"
              className="absolute top-[2%] left-[60%] flex size-[17px] items-center justify-center rounded-full text-white ring-2 ring-white"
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
      </span>
    </>
  );

  if (status && onSelect) {
    return (
      <button
        type="button"
        aria-label={label}
        aria-pressed={selected}
        tabIndex={dimmed ? -1 : 0}
        onClick={() => onSelect(marker.id)}
        style={style}
        className={className}
      >
        {body}
      </button>
    );
  }

  return (
    <Link
      href={`/harta?categorie=${category}`}
      aria-label={`${label} pe hartă`}
      style={style}
      className={className}
    >
      {body}
    </Link>
  );
}
