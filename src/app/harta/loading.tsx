import { MapSkeleton } from "@/components/map/map-skeleton";
import { SiteHeader } from "@/components/site/header";

/**
 * Ce vezi în clipa în care apeși „Harta". Scheletul vine odată cu preîncărcarea
 * linkului, deci apare fără nicio cerere către server.
 */
export default function MapLoading() {
  return (
    <>
      <SiteHeader />
      <main id="continut" className="relative flex-1">
        <MapSkeleton />
      </main>
    </>
  );
}
