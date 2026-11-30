"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { t } from "@/lib/messages";

/**
 * Trei alegeri, nu un comutator. Cu un comutator, primul click scria o temă fixă
 * și site-ul nu mai urma niciodată sistemul, fără vreo cale de întoarcere.
 */
const OPTIONS = [
  { value: "system", label: t.nav.themeSystem, Icon: Monitor },
  { value: "light", label: t.nav.themeLight, Icon: Sun },
  { value: "dark", label: t.nav.themeDark, Icon: Moon },
] as const;

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-xl" aria-label={t.nav.theme}>
          {/* Both icons render; CSS decides which one is visible, so the button
              looks right on the server too and never flashes the wrong symbol. */}
          <Sun aria-hidden="true" className="hidden dark:block" />
          <Moon aria-hidden="true" className="block dark:hidden" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={theme ?? "system"} onValueChange={setTheme}>
          {OPTIONS.map(({ value, label, Icon }) => (
            <DropdownMenuRadioItem key={value} value={value}>
              <Icon aria-hidden="true" />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
