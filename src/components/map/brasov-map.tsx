"use client";

import type { Map as MapLibreMap, StyleSpecification } from "maplibre-gl";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import "maplibre-gl/dist/maplibre-gl.css";

import { t } from "@/lib/messages";
import { cn } from "@/lib/utils";

import { MapControls } from "./controls/map-controls";
import { applyThreeDLayers, enterThreeD, exitThreeD } from "./map-3d";
import { BRASOV_CENTER, DEFAULT_ZOOM, MAP_STYLE_URL, MIN_ZOOM } from "./map-config";
import { MapProvider } from "./map-context";
import { applyMapTheme, type MapThemeName, PALETTES } from "./map-theme";

type BrasovMapProps = {
  className?: string;
  /** Conținut așezat peste hartă, cu acces la instanța ei prin context. */
  children?: React.ReactNode;
  /** Unde pornește harta; implicit, tot orașul. Se citește o singură dată. */
  start?: { latitude: number; longitude: number; zoom: number };
  /**
   * Hartă de privit, nu de folosit: fără mutare, zoom sau butoane. Pentru
   * previzualizări, ca locul unei sesizări la verificare.
   */
  still?: boolean;
  /** Fără butonul de localizare, când pagina îl are în altă parte. */
  locate?: boolean;
};

/** Serverul de dale, de fonturi și de sprite-uri; deschidem conexiunea din timp. */
const TILE_ORIGIN = "https://tiles.openfreemap.org";

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function BrasovMap({
  className,
  children,
  start,
  still = false,
  locate = true,
}: BrasovMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [is3d, setIs3d] = useState(false);

  const { resolvedTheme } = useTheme();
  const theme: MapThemeName = resolvedTheme === "dark" ? "dark" : "light";

  /** Stilul brut de la OpenFreeMap, păstrat ca să îl recompunem fără să îl re-descărcăm. */
  const baseStyleRef = useRef<StyleSpecification | null>(null);
  const appliedThemeRef = useRef<MapThemeName | null>(null);

  /**
   * Harta se creează o singură dată, dar `resolvedTheme` se lămurește abia după
   * hidratare. Ținem tema într-un ref ca efectul de montare să o citească la zi,
   * fără să depindă de ea și să reconstruiască harta la fiecare comutare.
   */
  const themeRef = useRef(theme);
  // Pornirea și felul hărții se citesc o singură dată, la creare.
  const setupRef = useRef({ start, still });
  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let instance: MapLibreMap | undefined;

    void (async () => {
      // Biblioteca și stilul se cer în paralel: sunt independente și amândouă
      // trebuie să fie gata înainte de primul cadru.
      const [maplibregl, baseStyle] = await Promise.all([
        import("maplibre-gl"),
        fetch(MAP_STYLE_URL).then((response) => response.json() as Promise<StyleSpecification>),
      ]);
      if (cancelled) return;

      baseStyleRef.current = baseStyle;
      appliedThemeRef.current = themeRef.current;

      instance = new maplibregl.Map({
        container,
        style: applyMapTheme(baseStyle, PALETTES[themeRef.current]),
        center: setupRef.current.start
          ? [setupRef.current.start.longitude, setupRef.current.start.latitude]
          : BRASOV_CENTER,
        zoom: setupRef.current.start?.zoom ?? DEFAULT_ZOOM,
        interactive: !setupRef.current.still,
        minZoom: MIN_ZOOM,
        // Harta pornește plată; înclinarea se deschide odată cu relieful.
        maxPitch: 0,
        attributionControl: false,
        // Implicit 300ms; mai scurt, etichetele apar odată cu dalele, nu după ele.
        fadeDuration: 120,
      });

      // Sprite-ul furnizorului nu are desen pentru fiecare clasă de punct de
      // interes. Fără o imagine înregistrată, MapLibre scrie o avertizare pentru
      // fiecare lipsă; cu una goală, eticheta se desenează fără icoană și atât.
      instance.on("styleimagemissing", (event) => {
        if (instance?.hasImage(event.id)) return;
        instance?.addImage(event.id, { width: 1, height: 1, data: new Uint8Array(4) });
      });

      instance.once("load", () => {
        if (!cancelled) setMap(instance ?? null);
      });
    })();

    return () => {
      cancelled = true;
      setMap(null);
      instance?.remove();
    };
  }, []);

  // Schimbarea temei re-colorează stilul existent. `diff: true` păstrează camera
  // și sursele deja încărcate, inclusiv relieful.
  useEffect(() => {
    const baseStyle = baseStyleRef.current;
    if (!map || !baseStyle || appliedThemeRef.current === theme) return;

    appliedThemeRef.current = theme;
    map.setStyle(applyMapTheme(baseStyle, PALETTES[theme], { buildings3d: is3d }), { diff: true });

    if (is3d) {
      map.once("styledata", () => applyThreeDLayers(map, theme));
    }
  }, [map, theme, is3d]);

  const toggle3d = useCallback(() => {
    if (!map) return;

    const animate = !prefersReducedMotion();
    const next = !is3d;
    setIs3d(next);

    if (!next) {
      exitThreeD(map, animate);
      return;
    }

    void enterThreeD(map, theme, animate).then((withRelief) => {
      if (!withRelief)
        toast.info(t.map.reliefUnavailable, { description: t.map.reliefUnavailableHint });
    });
  }, [map, theme, is3d]);

  return (
    <div className={cn("bg-muted relative", className)}>
      <link rel="preconnect" href={TILE_ORIGIN} crossOrigin="anonymous" />
      <link rel="dns-prefetch" href={TILE_ORIGIN} />

      {/* .maplibregl-map forțează position: relative, deci întindem containerul cu h-full, nu cu inset-0. */}
      <div ref={containerRef} data-testid="map-canvas" className="h-full w-full" />

      <MapProvider value={map}>
        {children}
        {!still && (
          <MapControls ready={Boolean(map)} is3d={is3d} onToggle3d={toggle3d} locate={locate} />
        )}
      </MapProvider>

      {!map && (
        <p
          role="status"
          className="text-muted-foreground absolute inset-0 flex items-center justify-center text-sm"
        >
          {t.map.loading}
        </p>
      )}
    </div>
  );
}
