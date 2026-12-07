"use client";

import {
  ArrowLeft,
  ArrowRight,
  Image as ImageIcon,
  Loader2,
  LocateFixed,
  MapPin,
} from "lucide-react";
import type { Map as MapLibreMap } from "maplibre-gl";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { BrasovMap } from "@/components/map/brasov-map";
import { useMapInstance } from "@/components/map/map-context";
import { useReportAddress } from "@/components/map/use-report-address";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { plusCode } from "@/lib/geo/address";
import { inServiceArea } from "@/lib/geo/area";
import { t } from "@/lib/messages";
import { cn } from "@/lib/utils";
import type { ReportPlace } from "@/lib/report/draft";
import type { GeoPoint } from "@/lib/report/photo";
import { nearestAddress, preloadAddresses, type PlaceResult } from "@/lib/search/places";

import { PlaceSearch } from "./place-search";

/** Sub zoomul ăsta, un punct pe hartă acoperă câteva străzi: prea vag pentru o sesizare. */
const PICK_MIN_ZOOM = 15;

/** Cât de aproape aducem harta pe locul din poză sau pe cel ales deja. */
const PLACE_ZOOM = 17;

/** Cât de aproape de pin trebuie să fie un loc cu nume (magazin, benzinărie) ca să-l numim. */
const SPOT_RADIUS_M = 30;

type View = { place: ReportPlace; zoom: number };
/** Unde zboară harta. `label`: numele locului ales din căutare (un magazin, o școală). */
type Target = { point: GeoPoint; zoom: number; label?: string };

/** Șase zecimale: cam zece centimetri. Mai mult n-ajută, doar face cereri diferite. */
const round = (value: number) => Math.round(value * 1e6) / 1e6;

const nameOf = (properties: Record<string, unknown> | null | undefined) =>
  typeof properties?.name === "string" && properties.name.trim() ? properties.name.trim() : null;

/**
 * Locul cu nume de sub pin, citit din chiar harta desenată: întâi cel mai apropiat
 * punct de interes (magazin, benzinărie, școală) din câțiva zeci de metri, apoi
 * zona în care stă pinul (un parc, o piață).
 */
/** Metri pe pixel la zoomul curent, pentru dalele vectoriale de 512 px. */
function metresPerPixel(map: MapLibreMap): number {
  const { lat } = map.getCenter();
  return (40_075_016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** map.getZoom());
}

function spotAt(map: MapLibreMap): string | null {
  const center = map.getCenter();
  const pixel = map.project(center);
  const reach = Math.min(90, Math.max(12, SPOT_RADIUS_M / metresPerPixel(map)));

  let best: string | null = null;
  let bestDistance = Infinity;
  for (const feature of map.queryRenderedFeatures([
    [pixel.x - reach, pixel.y - reach],
    [pixel.x + reach, pixel.y + reach],
  ])) {
    const name = nameOf(feature.properties);
    if (!name || feature.sourceLayer !== "poi" || feature.geometry.type !== "Point") continue;
    const [lng, lat] = feature.geometry.coordinates;
    const at = map.project([lng, lat]);
    const distance = Math.hypot(at.x - pixel.x, at.y - pixel.y);
    if (distance <= reach && distance < bestDistance) {
      best = name;
      bestDistance = distance;
    }
  }
  if (best) return best;

  const area = map
    .queryRenderedFeatures(pixel)
    .find((feature) => feature.sourceLayer === "park" && nameOf(feature.properties));
  return nameOf(area?.properties);
}

/**
 * Numele de sub pin: cel din hartă, iar dacă omul a ales un loc din căutare și
 * pinul stă pe el, numele din căutare, care e mai lămurit („Gara Bartolomeu", nu
 * doar „Bartolomeu").
 */
function chooseSpot(onMap: string | null, picked: string | undefined): string | null {
  if (!picked) return onMap;
  if (!onMap || plainName(picked).includes(plainName(onMap))) return picked;
  return onMap;
}

const plainName = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Ține minte locul de sub pin după fiecare mișcare încheiată. Pinul stă fix în
 * mijloc; omul mută harta sub el, ca la aplicațiile de taxi: pe telefon e mult
 * mai precis decât să nimerești cu degetul un punct.
 */
function CenterTracker({
  start,
  goTo,
  onView,
}: {
  start: GeoPoint | null;
  goTo: Target | null;
  onView: (view: View) => void;
}) {
  const map = useMapInstance();
  const started = useRef(false);
  // Locul ales din căutare: cât timp pinul stă pe el, îl numim, chiar dacă harta
  // nu-i desenează eticheta la zoomul ăsta.
  const picked = useRef<Target | null>(null);
  useEffect(() => {
    picked.current = goTo?.label ? goTo : null;
  }, [goTo]);

  useEffect(() => {
    if (!map) return;
    if (!started.current && start) {
      map.jumpTo({ center: [start.longitude, start.latitude], zoom: PLACE_ZOOM });
    }
    started.current = true;

    const report = () => {
      const center = map.getCenter();
      const point = { latitude: round(center.lat), longitude: round(center.lng) };
      const chosen = picked.current;
      const onChosen =
        chosen?.label &&
        map.project([chosen.point.longitude, chosen.point.latitude]).dist(map.project(center)) <
          SPOT_RADIUS_M / metresPerPixel(map);
      onView({
        place: { point, spot: chooseSpot(spotAt(map), onChosen ? chosen.label : undefined) },
        zoom: map.getZoom(),
      });
    };
    // Prima citire după ce harta s-a desenat, ca locurile cu nume să fie deja acolo.
    if (map.loaded()) report();
    else map.once("idle", report);
    map.on("moveend", report);
    return () => {
      map.off("moveend", report);
      map.off("idle", report);
    };
  }, [map, start, onView]);

  useEffect(() => {
    if (map && goTo) {
      map.flyTo({ center: [goTo.point.longitude, goTo.point.latitude], zoom: goTo.zoom });
    }
  }, [map, goTo]);

  return null;
}

/**
 * Locul, scris pentru om: numele locului de sub pin (dacă e unul), adresa și,
 * între paranteze, codul exact al punctului, care se schimbă la fiecare mișcare.
 * Așa se vede că sesizarea are un punct precis, chiar și în mijlocul unui parc.
 */
export function PlaceLabel({
  place,
  inline = false,
}: {
  place: ReportPlace;
  /** Pe ecran lat, numele locului și adresa pe un singur rând (la verificare). */
  inline?: boolean;
}) {
  const { latitude, longitude } = place.point;
  const address = useReportAddress(latitude, longitude);
  const code = plusCode(latitude, longitude);

  // Prima adresă vine pe loc, din indexul local (casa de lângă pin); cea de la
  // server, cu cartierul, o înlocuiește când sosește.
  const key = `${latitude},${longitude}`;
  const [guess, setGuess] = useState<{ key: string; label: string | null } | null>(null);
  useEffect(() => {
    let current = true;
    void nearestAddress({ latitude, longitude })
      .then((label) => current && setGuess({ key, label }))
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [key, latitude, longitude]);

  const text =
    address.status === "ready"
      ? address.label
      : address.status === "failed"
        ? t.map.addressUnavailable
        : guess?.key === key
          ? guess.label
          : null;
  // Când adresa e chiar codul locului, nu-l mai scriem o dată între paranteze.
  const showCode = !(address.status === "ready" && address.kind === "code");

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-0.5",
        inline && "sm:flex-row sm:items-baseline sm:gap-2",
      )}
    >
      {place.spot && (
        <p className={cn("truncate font-semibold", inline && "sm:shrink-0")}>
          {place.spot}
          {inline && (
            <span className="text-muted-foreground hidden font-normal sm:inline" aria-hidden="true">
              {" "}
              ·
            </span>
          )}
        </p>
      )}
      {text === null ? (
        <Skeleton className="h-5 w-48" />
      ) : (
        <p
          className={
            place.spot ? "text-muted-foreground text-sm leading-snug" : "leading-snug font-semibold"
          }
        >
          {text}
          {showCode && (
            <span className="text-muted-foreground font-normal whitespace-nowrap tabular-nums">
              {" "}
              ({code})
            </span>
          )}
        </p>
      )}
    </div>
  );
}

/**
 * Locul sesizării: căutare deasupra hărții, pinul fix în mijloc și, dedesubt,
 * locul ales. Pornește din locul ales deja, apoi din locul salvat în poză;
 * altfel, din tot orașul. „Continuă" așteaptă un zoom destul de mare și un loc
 * din zona noastră.
 */
export function PlaceStep({
  place,
  photoPlace,
  onBack,
  onConfirm,
}: {
  place: ReportPlace | null;
  photoPlace: GeoPoint | null;
  onBack: () => void;
  onConfirm: (place: ReportPlace) => void;
}) {
  const [start] = useState(() => place?.point ?? photoPlace);
  // Adresele cu număr se aduc de cum se deschide pasul: din ele vine adresa instant.
  useEffect(() => preloadAddresses(), []);
  const [goTo, setGoTo] = useState<Target | null>(null);
  const [view, setView] = useState<View | null>(null);
  const onView = useCallback((next: View) => setView(next), []);

  const precise = (view?.zoom ?? 0) >= PICK_MIN_ZOOM;
  const inside = view ? inServiceArea(view.place.point) : true;
  const ready = view !== null && precise && inside;

  // Locul tău, dintr-o singură citire: harta zboară acolo, pinul rămâne în mijloc.
  const [locating, setLocating] = useState(false);
  const locate = () => {
    const fail = (denied: boolean) => {
      setLocating(false);
      toast.error(denied ? t.map.locationDenied : t.map.locationUnavailable, {
        description: denied ? t.map.locationDeniedHint : t.map.locationUnavailableHint,
      });
    };
    if (!("geolocation" in navigator)) return fail(false);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        setGoTo({ point: { latitude: coords.latitude, longitude: coords.longitude }, zoom: 18 });
      },
      (error) => fail(error.code === error.PERMISSION_DENIED),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 30_000 },
    );
  };

  const pick = useCallback((result: PlaceResult) => {
    setGoTo({
      point: { latitude: result.latitude, longitude: result.longitude },
      zoom: result.kind === "address" ? 18.5 : PLACE_ZOOM,
      label: result.kind === "place" ? result.label : undefined,
    });
  }, []);

  return (
    // Pe telefon, cardul de jos păstrează o margine față de capătul ecranului.
    <div className="flex min-h-0 flex-1 flex-col gap-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-0">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-bold sm:text-3xl">{t.report.placeTitle}</h1>
        <p className="text-muted-foreground text-sm leading-relaxed sm:text-base">
          {t.report.placeHint}
        </p>
      </div>

      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <PlaceSearch near={view?.place.point ?? null} onPick={pick} />
        </div>
        <Button
          type="button"
          variant="outline"
          size="xl"
          className="shrink-0 text-sm"
          disabled={locating}
          aria-busy={locating}
          onClick={locate}
        >
          {locating ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <LocateFixed aria-hidden="true" />
          )}
          {/* Pe telefonul îngust rămâne doar semnul; numele îl spune eticheta. */}
          <span className="sr-only sm:not-sr-only">{t.report.locateMe}</span>
        </Button>
      </div>

      {/*
        Harta ia tot ce rămâne din card (pe telefon, din ecran).
      */}
      <div className="border-border relative min-h-[22rem] flex-1 overflow-hidden rounded-2xl border sm:min-h-56">
        <BrasovMap className="absolute inset-0" locate={false}>
          <CenterTracker start={start} goTo={goTo} onView={onView} />
        </BrasovMap>

        {/* Pinul fix din mijloc: vârful lui e locul ales. */}
        <div className="pointer-events-none absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-full">
          <MapPin
            className="fill-primary text-background size-11 drop-shadow-md"
            strokeWidth={1.5}
            aria-label={t.report.placePin}
          />
        </div>
        <span className="bg-foreground/60 pointer-events-none absolute top-1/2 left-1/2 z-10 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full" />
      </div>

      {/* Pe ecran lat locul ales și butoanele stau pe același rând, ca harta să aibă loc. */}
      <div className="border-border bg-card flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:py-3">
        <div className="flex min-h-6 items-start gap-2 sm:min-w-0 sm:flex-1" aria-live="polite">
          <MapPin className="text-primary mt-0.5 size-5 shrink-0" aria-hidden="true" />
          {!view ? (
            <Skeleton className="h-5 w-48" />
          ) : !inside ? (
            <p className="text-destructive text-sm">{t.report.placeOutside}</p>
          ) : !precise ? (
            <p className="text-muted-foreground text-sm">{t.report.placeZoomIn}</p>
          ) : (
            <PlaceLabel place={view.place} />
          )}
        </div>

        {photoPlace && (
          <Button
            type="button"
            variant="outline"
            size="xl"
            className="text-sm"
            onClick={() => setGoTo({ point: { ...photoPlace }, zoom: PLACE_ZOOM })}
          >
            <ImageIcon aria-hidden="true" />
            {t.report.placeFromPhoto}
          </Button>
        )}

        <div className="flex shrink-0 gap-2">
          <Button type="button" variant="outline" size="xl" className="text-sm" onClick={onBack}>
            <ArrowLeft aria-hidden="true" />
            {t.report.back}
          </Button>
          <Button
            type="button"
            size="xl"
            className="flex-1 text-sm sm:flex-none"
            disabled={!ready}
            onClick={() => view && onConfirm(view.place)}
          >
            {t.report.next}
            <ArrowRight aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );
}
