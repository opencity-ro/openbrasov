"use client";

import { useMemo, useSyncExternalStore } from "react";

/**
 * Conectarea începută, ținută minte în fila curentă: adresa la care a plecat
 * codul și momentul trimiterii. Așa, un refresh pe ecranul cu codul te lasă pe
 * același ecran, cu același cronometru.
 *
 * Stă în `sessionStorage`, nu în adresa paginii: emailul nu ajunge în istoric
 * sau în linkuri, iar totul dispare când închizi fila. Starea expiră odată cu
 * codul. Fiecare acces e prins în `try`, fiindcă unele browsere blochează
 * stocarea (fereastră privată, date șterse); atunci pagina merge ca înainte.
 */

const KEY = "openbrasov:conectare";
const CHANGED = "openbrasov:conectare-schimbata";

/** Cât rămâne valabilă starea: cât e bun și codul. */
const TTL_MS = 10 * 60_000;

export type PendingLogin = { email: string; sentAt: number };

/** Conținutul brut din filă, doar cât n-a expirat; expirarea se citește din el. */
function read(): string | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    const sentAt = (JSON.parse(raw) as Partial<PendingLogin>).sentAt;
    return typeof sentAt === "number" && Date.now() - sentAt <= TTL_MS ? raw : null;
  } catch {
    return null;
  }
}

function notify() {
  window.dispatchEvent(new Event(CHANGED));
}

export function savePendingLogin(value: PendingLogin) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // Fără stocare, un refresh te întoarce la email; restul merge.
  }
  notify();
}

export function clearPendingLogin() {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // Nimic de șters.
  }
  notify();
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/**
 * Conectarea începută în fila asta, dacă există și n-a expirat. Pe server și la
 * hidratare întoarce `null`, ca pagina statică să se potrivească; imediat după,
 * citește fila.
 */
export function usePendingLogin(): PendingLogin | null {
  const raw = useSyncExternalStore(subscribe, read, () => null);

  return useMemo(() => {
    if (!raw) return null;
    try {
      const value = JSON.parse(raw) as Partial<PendingLogin>;
      if (typeof value.email !== "string" || typeof value.sentAt !== "number") return null;
      return { email: value.email, sentAt: value.sentAt };
    } catch {
      return null;
    }
  }, [raw]);
}
