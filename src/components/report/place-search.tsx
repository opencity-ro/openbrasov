"use client";

import { Building2, Loader2, MapPin, Route } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { t } from "@/lib/messages";
import { preloadPlaces, searchPlaces, type PlaceResult } from "@/lib/search/places";

const ICONS = { street: Route, address: Building2, place: MapPin } as const;

/**
 * Căutarea unei străzi, a unei adrese sau a unui loc, deasupra hărții. Răspunde
 * la fiecare literă (căutarea e locală), iar alegerea mută harta acolo; locul
 * exact se fixează apoi cu pinul.
 */
export function PlaceSearch({
  near,
  onPick,
}: {
  /** Centrul hărții: dintre locurile cu același nume, cele de aici vin primele. */
  near: { latitude: number; longitude: number } | null;
  onPick: (result: PlaceResult) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [found, setFound] = useState<{ query: string; results: PlaceResult[] } | null>(null);

  useEffect(() => preloadPlaces(), []);

  // Centrul hărții se citește la fiecare căutare, dar mutarea hărții nu caută din nou.
  const nearRef = useRef(near);
  useEffect(() => {
    nearRef.current = near;
  }, [near]);

  useEffect(() => {
    let current = true;
    void searchPlaces(query, nearRef.current)
      .then((results) => current && setFound({ query, results }))
      .catch(() => current && setFound({ query, results: [] }));
    return () => {
      current = false;
    };
  }, [query]);

  const typed = query.trim().length >= 2;
  const results = found?.query === query ? found.results : null;

  return (
    <Command shouldFilter={false} loop className="relative">
      <CommandInput
        value={query}
        onValueChange={(value) => {
          setQuery(value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        placeholder={t.report.searchPlaceholder}
        aria-label={t.report.searchLabel}
      />
      {open && typed && (
        <CommandList className="bg-popover border-border absolute top-full right-0 left-0 z-30 mt-2 rounded-xl border p-1 shadow-lg">
          {results === null ? (
            <div className="text-muted-foreground flex items-center gap-2 px-3 py-4 text-sm">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {t.report.searching}
            </div>
          ) : (
            <CommandEmpty>{t.report.searchEmpty}</CommandEmpty>
          )}
          {results?.map((result) => {
            const Icon = ICONS[result.kind];
            return (
              <CommandItem
                key={result.id}
                value={result.id}
                // Alegerea pe mouse vine înaintea pierderii focusului: lista nu se închide sub deget.
                onMouseDown={(event) => event.preventDefault()}
                onSelect={() => {
                  setQuery(result.label);
                  setOpen(false);
                  onPick(result);
                }}
              >
                <Icon className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{result.label}</span>
                  {(result.address || result.locality) && (
                    <span className="text-muted-foreground block truncate text-xs">
                      {[result.address, result.locality].filter(Boolean).join(", ")}
                    </span>
                  )}
                </span>
              </CommandItem>
            );
          })}
        </CommandList>
      )}
    </Command>
  );
}
