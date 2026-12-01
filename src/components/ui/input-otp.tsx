"use client";

import { OTPInput, OTPInputContext } from "input-otp";
import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Câmpul de cod pe căsuțe, din shadcn/ui, peste `input-otp`.
 *
 * Dedesubt e un singur câmp de text invizibil: lipirea înlocuiește tot codul,
 * completarea automată a telefonului merge, iar cititoarele de ecran văd un
 * câmp obișnuit. Căsuțele doar desenează ce e în el.
 */
function InputOTP({
  className,
  containerClassName,
  ...props
}: React.ComponentProps<typeof OTPInput> & {
  containerClassName?: string;
}) {
  return (
    <OTPInput
      data-slot="input-otp"
      containerClassName={cn(
        "flex w-full min-w-0 items-center gap-2 has-disabled:opacity-60",
        containerClassName,
      )}
      spellCheck={false}
      className={cn("disabled:cursor-not-allowed", className)}
      {...props}
    />
  );
}

function InputOTPGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="input-otp-group"
      className={cn("flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2", className)}
      {...props}
    />
  );
}

/** O căsuță: caracterul ei, iar pe căsuța activă, cursorul care clipește. */
function InputOTPSlot({
  index,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  index: number;
}) {
  const context = React.useContext(OTPInputContext);
  const { char, hasFakeCaret, isActive } = context?.slots[index] ?? {};

  return (
    <div
      data-slot="input-otp-slot"
      data-active={isActive}
      data-filled={Boolean(char)}
      className={cn(
        "border-input bg-background dark:bg-input/30 relative flex h-13 min-w-0 flex-1 items-center justify-center rounded-lg border font-mono text-xl font-semibold uppercase tabular-nums transition-[border-color,box-shadow] duration-150 outline-none sm:h-14 sm:text-2xl",
        "data-[filled=true]:border-foreground/25",
        "data-[active=true]:border-ring data-[active=true]:ring-ring/15 data-[active=true]:z-10 data-[active=true]:ring-3",
        "aria-invalid:border-destructive data-[active=true]:aria-invalid:ring-destructive/20",
        className,
      )}
      {...props}
    >
      {char}
      {hasFakeCaret && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="animate-caret-blink bg-foreground h-6 w-px duration-1000" />
        </div>
      )}
    </div>
  );
}

function InputOTPSeparator({ ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="input-otp-separator"
      role="separator"
      className="text-muted-foreground"
      {...props}
    >
      <span aria-hidden="true" className="block h-px w-3 bg-current" />
    </div>
  );
}

export { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot };
