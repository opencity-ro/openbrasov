import { t } from "@/lib/messages";

/**
 * Locul hărții cât timp nu există încă. Arată exact ca harta înainte de primul
 * cadru, ca trecerea de la schelet la hartă să nu se vadă ca un salt.
 */
export function MapSkeleton() {
  return (
    <div className="bg-muted absolute inset-0">
      <p
        role="status"
        className="text-muted-foreground absolute inset-0 flex items-center justify-center text-sm"
      >
        {t.map.loading}
      </p>
    </div>
  );
}
