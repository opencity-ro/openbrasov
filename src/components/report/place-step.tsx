"use client";

import { ArrowLeft, ArrowRight, Image as ImageIcon, MapPin } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { BrasovMap } from "@/components/map/brasov-map";
import { useMapInstance } from "@/components/map/map-context";
import { useReportAddress } from "@/components/map/use-report-address";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { inServiceArea } from "@/lib/geo/area";
import { t } from "@/lib/messages";
import type { GeoPoint } from "@/lib/report/photo";

/** Sub zoomul ăsta, un punct pe hartă acoperă câteva străzi: prea vag pentru o sesizare. */
const PICK_MIN_ZOOM = 15;

/** Cât de aproape aducem harta pe locul din poză sau pe cel ales deja. */
const PLACE_ZOOM = 17;

type View = { point: GeoPoint; zoom: number };

/** Șase zecimale: cam zece centimetri. Mai mult n-ajută, doar face cereri diferite. */
const round = (value: number) => Math.round(value * 1e6) / 1e6;

/**
 * Ține minte centrul hărții, adică locul de sub pin, după fiecare mișcare
 * încheiată. Pinul stă fix în mijloc; omul mută harta sub el, ca la aplicațiile
 * de taxi: pe telefon e mult mai precis decât să nimerești cu degetul un punct.
 */
function CenterTracker({
  start,
  goTo,
  onView,
}: {
  start: GeoPoint | null;
  goTo: GeoPoint | null;
  onView: (view: View) => void;
}) {
  const map = useMapInstance();
  const started = useRef(false);

  useEffect(() => {
    if (!map) return;
    if (!started.current && start) {
      map.jumpTo({ center: [start.longitude, start.latitude], zoom: PLACE_ZOOM });
    }
    started.current = true;

    const report = () => {
      const center = map.getCenter();
      onView({
        point: { latitude: round(center.lat), longitude: round(center.lng) },
        zoom: map.getZoom(),
      });
    };
    report();
    map.on("moveend", report);
    return () => {
      map.off("moveend", report);
    };
  }, [map, start, onView]);

  useEffect(() => {
    if (map && goTo) {
      map.flyTo({ center: [goTo.longitude, goTo.latitude], zoom: PLACE_ZOOM });
    }
  }, [map, goTo]);

  return null;
}

function AddressLine({ point }: { point: GeoPoint }) {
  const address = useReportAddress(point.latitude, point.longitude);
  if (address.status === "loading") return <Skeleton className="h-5 w-48" />;
  return (
    <p className="line-clamp-2 leading-snug font-medium">
      {address.status === "ready" ? address.label : t.map.addressUnavailable}
    </p>
  );
}

/**
 * Locul sesizării. Pornește din locul ales deja, apoi din locul salvat în poză;
 * altfel, din tot orașul, cu rugămintea să apropii harta. „Continuă" așteaptă un
 * zoom destul de mare și un loc din zona noastră.
 */
export function PlaceStep({
  place,
  photoPlace,
  onBack,
  onConfirm,
}: {
  place: GeoPoint | null;
  photoPlace: GeoPoint | null;
  onBack: () => void;
  onConfirm: (point: GeoPoint) => void;
}) {
  const [start] = useState(() => place ?? photoPlace);
  const [goTo, setGoTo] = useState<GeoPoint | null>(null);
  const [view, setView] = useState<View | null>(null);
  const onView = useCallback((next: View) => setView(next), []);

  const precise = (view?.zoom ?? 0) >= PICK_MIN_ZOOM;
  const inside = view ? inServiceArea(view.point) : true;
  const ready = view !== null && precise && inside;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-bold sm:text-3xl">{t.report.placeTitle}</h1>
        <p className="text-muted-foreground text-sm leading-relaxed sm:text-base">
          {t.report.placeHint}
        </p>
      </div>

      <div className="border-border relative min-h-[22rem] flex-1 overflow-hidden rounded-2xl border">
        <BrasovMap className="absolute inset-0">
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

      <div className="border-border bg-card flex flex-col gap-3 rounded-2xl border p-4">
        <div className="flex min-h-6 items-center gap-2" aria-live="polite">
          <MapPin className="text-primary size-5 shrink-0" aria-hidden="true" />
          {!view ? (
            <Skeleton className="h-5 w-48" />
          ) : !inside ? (
            <p className="text-destructive text-sm">{t.report.placeOutside}</p>
          ) : !precise ? (
            <p className="text-muted-foreground text-sm">{t.report.placeZoomIn}</p>
          ) : (
            <AddressLine point={view.point} />
          )}
        </div>

        {photoPlace && (
          <Button
            type="button"
            variant="outline"
            size="xl"
            className="text-sm"
            onClick={() => setGoTo({ ...photoPlace })}
          >
            <ImageIcon aria-hidden="true" />
            {t.report.placeFromPhoto}
          </Button>
        )}

        <div className="flex gap-2">
          <Button type="button" variant="outline" size="xl" className="text-sm" onClick={onBack}>
            <ArrowLeft aria-hidden="true" />
            {t.report.back}
          </Button>
          <Button
            type="button"
            size="xl"
            className="flex-1 text-sm"
            disabled={!ready}
            onClick={() => view && onConfirm(view.point)}
          >
            {t.report.next}
            <ArrowRight aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );
}
