"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { t } from "@/lib/messages";

/**
 * Un singur buton, trei teme, pe rând: ca sistemul, luminoasă, întunecată. Cu
 * doar două stări, primul click scria o temă fixă și site-ul nu mai putea urma
 * sistemul; acum „ca sistemul" e mereu la un click distanță.
 */
const CYCLE = [
  { value: "system", label: t.nav.themeSystem, Icon: Monitor },
  { value: "light", label: t.nav.themeLight, Icon: Sun },
  { value: "dark", label: t.nav.themeDark, Icon: Moon },
] as const;

const noSubscription = () => () => {};

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  // Tema salvată stă în browser, pe care serverul nu-l vede. Până la hidratare
  // arătăm „ca sistemul", ca serverul și primul cadru să coincidă.
  const hydrated = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );

  const index = Math.max(
    0,
    CYCLE.findIndex((option) => option.value === (hydrated ? theme : "system")),
  );
  const current = CYCLE[index];
  const next = CYCLE[(index + 1) % CYCLE.length];

  return (
    <Button
      variant="ghost"
      size="icon-xl"
      aria-label={`${t.nav.theme}: ${current.label}`}
      title={current.label}
      onClick={() => setTheme(next.value)}
    >
      <current.Icon aria-hidden="true" />
    </Button>
  );
}
