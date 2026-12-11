"use client";

import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/utils";

/** Conturul bulei din semn (același ca în `LogoMark`), fără inelul decupat. */
const BUBBLE =
  "M11 2H21A7 7 0 0 1 28 9V19A7 7 0 0 1 21 26L17.1 28.9A1.1 1.1 0 0 1 14.9 28.9L11 26A7 7 0 0 1 4 19V9A7 7 0 0 1 11 2Z";

const LOOP = { duration: 1.6, repeat: Infinity } as const;

/**
 * Semnul nostru care lucrează: o linie verde aleargă pe conturul bulei, iar
 * punctul portocaliu bate și trimite unde în jur. Cu mișcarea redusă, semnul
 * stă pe loc, întreg.
 */
export function LogoLoader({ size = 64, className }: { size?: number; className?: string }) {
  const still = useReducedMotion();
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={cn("shrink-0 overflow-visible", className)}
    >
      <path d={BUBBLE} className="fill-primary/10 stroke-primary/25" strokeWidth={1.5} />
      {!still && (
        <motion.path
          d={BUBBLE}
          className="stroke-primary"
          strokeWidth={2}
          strokeLinecap="round"
          initial={{ pathLength: 0.3, pathOffset: 0 }}
          animate={{ pathOffset: [0, 1] }}
          transition={{ ...LOOP, ease: "linear" }}
        />
      )}
      {!still && (
        <motion.circle
          cx={16}
          cy={14}
          r={5.2}
          stroke="var(--brand-orange)"
          strokeWidth={1}
          style={{ transformOrigin: "16px 14px" }}
          initial={{ scale: 1, opacity: 0.7 }}
          animate={{ scale: 2, opacity: 0 }}
          transition={{ ...LOOP, ease: "easeOut" }}
        />
      )}
      <motion.circle
        cx={16}
        cy={14}
        r={5.2}
        fill="var(--brand-orange)"
        style={{ transformOrigin: "16px 14px" }}
        animate={still ? undefined : { scale: [1, 0.78, 1] }}
        transition={{ ...LOOP, ease: "easeInOut" }}
      />
    </svg>
  );
}
