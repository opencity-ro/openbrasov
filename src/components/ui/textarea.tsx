import * as React from "react";

import { cn } from "@/lib/utils";

/** Câmpul de text pe mai multe rânduri din shadcn/ui, cu aceleași stări ca `Input`; crește cu textul. */
function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/15 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 field-sizing-content flex min-h-24 w-full rounded-xl border bg-transparent px-3 py-2.5 text-base leading-relaxed transition-colors outline-none focus-visible:ring-3 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:ring-3 sm:text-sm",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
