import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { Skeleton } from "@/components/ui/skeleton";

/** Forma profilului, cât se citesc datele contului: fără salt când apar. */
export default function ProfileLoading() {
  return (
    <>
      <SiteHeader />
      <main
        id="continut"
        aria-busy="true"
        className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 sm:py-16"
      >
        <div className="flex items-center gap-5">
          <Skeleton className="size-16 rounded-full sm:size-20" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-9 w-56" />
            <Skeleton className="h-4 w-72" />
          </div>
        </div>
        <div className="mt-10 flex flex-col gap-5">
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
