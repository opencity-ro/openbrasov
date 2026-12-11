/** Bara de jos cu butoanele: pe telefon rămâne la îndemână, lipită de marginea ecranului. */
export function Actions({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-background/95 border-border sm:bg-card sticky bottom-0 -mx-4 mt-auto flex gap-2 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:mx-0 sm:border-0 sm:px-0 sm:pb-0 sm:backdrop-blur-none">
      {children}
    </div>
  );
}
