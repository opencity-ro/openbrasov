"use client";

import {
  BellIcon,
  CheckIcon,
  Loader2Icon,
  TriangleAlertIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { Toaster as Sonner, type ToasterProps } from "sonner";

import { cn } from "@/lib/utils";

/** Tonul unui mesaj: culoarea discului din spatele iconiței. */
const TONES = {
  success: "bg-primary/12 text-primary",
  info: "bg-foreground/8 text-foreground",
  warning: "bg-[var(--brand-orange)]/15 text-[var(--brand-orange)]",
  error: "bg-destructive/12 text-destructive",
} as const;

/**
 * Iconița unui mesaj, pe un disc colorat după ton. Semnul e simplu (bifă, „x",
 * triunghi), fără cerc propriu: discul e deja cercul, iar două inele unul în altul
 * arătau încărcat. Același semn și pentru mesajele cu iconiță proprie
 * (`toast("…", { icon: <ToastIcon …/> })`).
 */
export function ToastIcon({
  icon: Icon,
  tone = "info",
  spin,
}: {
  icon: LucideIcon;
  tone?: keyof typeof TONES;
  spin?: boolean;
}) {
  return (
    <span className={cn("grid size-9 place-items-center rounded-full", TONES[tone])}>
      <Icon
        className={cn("size-[18px]", spin && "animate-spin")}
        strokeWidth={2.5}
        aria-hidden="true"
      />
    </span>
  );
}

/**
 * Mesajele scurte ale aplicației, toate la fel: jos în dreapta pe ecran lat (nu
 * acoperă antetul și bara de filtre a hărții), jos pe toată lățimea pe telefon.
 * Fontul e Outfit, ca restul site-ului (Sonner vine cu fontul sistemului).
 * Cardul urmează restul interfeței: colțuri mari, umbră moale, titlu și text pe
 * două niveluri, iconiță pe disc colorat.
 */
const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      position="bottom-right"
      offset={24}
      mobileOffset={{ bottom: 16, left: 12, right: 12 }}
      className="toaster group font-sans!"
      icons={{
        success: <ToastIcon icon={CheckIcon} tone="success" />,
        info: <ToastIcon icon={BellIcon} />,
        warning: <ToastIcon icon={TriangleAlertIcon} tone="warning" />,
        error: <ToastIcon icon={XIcon} tone="error" />,
        loading: <ToastIcon icon={Loader2Icon} spin />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "1rem",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "items-start! gap-3! p-4! shadow-lg! font-sans!",
          icon: "m-0! size-9! shrink-0",
          content: "min-w-0 gap-0.5! pt-1.5",
          title: "text-[0.9375rem]! leading-snug! font-semibold!",
          description: "text-muted-foreground! text-sm! leading-relaxed!",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
