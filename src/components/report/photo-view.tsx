import { cn } from "@/lib/utils";

/**
 * Poza întreagă, cu proporțiile ei, pe o ramă de orice formă: în spate aceeași
 * poză, estompată, umple golurile, ca o poză înaltă într-o ramă lată să nu fie
 * nici tăiată, nici întinsă. Umple părintele, care trebuie să fie `relative`.
 */
export function PhotoView({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "border-border bg-muted absolute inset-0 overflow-hidden rounded-2xl border",
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- adresă locală, fără optimizare */}
      <img
        src={src}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 size-full scale-110 object-cover opacity-60 blur-2xl"
      />
      {/* eslint-disable-next-line @next/next/no-img-element -- adresă locală, fără optimizare */}
      <img src={src} alt={alt} className="relative size-full object-contain" />
    </span>
  );
}
