"use client";

import { useSyncExternalStore } from "react";

import { BrasovMap } from "@/components/map/brasov-map";

const WIDE = "(min-width: 640px)";

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

/**
 * Fundalul sesizării pe ecran lat: harta orașului, nemișcată și încețoșată, ca
 * să se vadă despre ce e vorba fără să tragă privirea de la card. Pe telefon nu
 * se încarcă deloc: acolo ecranul e al sesizării.
 */
export function ReportBackdrop() {
  const wide = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
  if (!wide) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <BrasovMap still className="absolute -inset-10 blur-[6px]" />
      <div className="bg-background/50 absolute inset-0" />
    </div>
  );
}
