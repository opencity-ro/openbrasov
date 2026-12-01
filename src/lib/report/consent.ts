"use client";

import { useSyncExternalStore } from "react";

/**
 * Acordul dat înainte de prima sesizare, ținut minte pe dispozitiv, ca ecranul
 * să nu mai apară la fiecare sesizare. Versiunea intră în cheie: când se schimbă
 * ce colectăm, se schimbă versiunea și ecranul apare din nou.
 *
 * Fără acces la stocare (fereastră privată, date șterse) ecranul apare de
 * fiecare dată; restul merge la fel.
 */
const KEY = "openbrasov:acord-sesizari:1";
const CHANGED = "openbrasov:acord-schimbat";

function read(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

export function saveConsent() {
  try {
    window.localStorage.setItem(KEY, new Date().toISOString());
  } catch {
    // Acordul rămâne valabil cât e deschisă pagina.
  }
  window.dispatchEvent(new Event(CHANGED));
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** `null` până la hidratare: serverul nu știe ce e în browser. */
export function useConsent(): boolean | null {
  return useSyncExternalStore(subscribe, read, () => null);
}
