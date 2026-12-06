"use client";

import { Camera, House, Mail, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { t } from "@/lib/messages";

const LINK = "text-foreground font-medium underline underline-offset-4 hover:text-primary";

function Item({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="bg-muted text-foreground grid size-9 shrink-0 place-items-center rounded-xl">
        {icon}
      </span>
      <span className="text-muted-foreground pt-1.5 text-sm leading-relaxed">{children}</span>
    </li>
  );
}

/**
 * Acordul de dinainte de prima sesizare: ce folosim, de ce, și singurul lucru
 * care poate surprinde (numele și emailul tău ajung la instituție). Butonul
 * rămâne inactiv până la bifă.
 */
export function ConsentStep({ onAccept }: { onAccept: () => void }) {
  const [agreed, setAgreed] = useState(false);
  const [before, middle, after] = t.report.consentCheck.split(/\{terms\}|\{privacy\}/);

  return (
    // Pe ecran lat, acordul stă în mijlocul cardului, care are mărimea tuturor pașilor.
    <div className="flex flex-col gap-6 sm:flex-1 sm:justify-center">
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-bold">{t.report.consentTitle}</h1>
        <p className="text-muted-foreground leading-relaxed">{t.report.consentIntro}</p>
      </div>

      <section className="flex flex-col gap-4">
        <h2 className="font-semibold">{t.report.consentWhatTitle}</h2>
        <ul className="flex flex-col gap-3">
          <Item icon={<Camera className="size-[18px]" aria-hidden="true" />}>
            {t.report.consentPhotos}
          </Item>
          <Item icon={<Mail className="size-[18px]" aria-hidden="true" />}>
            {t.report.consentIdentity}
          </Item>
          <Item icon={<House className="size-[18px]" aria-hidden="true" />}>
            {t.report.consentHome}
          </Item>
        </ul>
      </section>

      <div
        role="note"
        className="flex gap-3 rounded-2xl border border-[var(--brand-orange)]/30 bg-[var(--brand-orange)]/8 p-4"
      >
        <TriangleAlert
          className="mt-0.5 size-5 shrink-0 text-[var(--brand-orange)]"
          aria-hidden="true"
        />
        <p className="text-sm leading-relaxed">
          <strong className="font-semibold">{t.report.consentWarningTitle}: </strong>
          {t.report.consentWarning}
        </p>
      </div>

      <label htmlFor="consent" className="flex cursor-pointer items-start gap-3">
        <Checkbox
          id="consent"
          checked={agreed}
          onCheckedChange={(value) => setAgreed(value === true)}
          className="mt-0.5"
        />
        <span className="text-sm leading-relaxed">
          {before}
          <Link href="/termeni" target="_blank" className={LINK}>
            {t.report.consentTerms}
          </Link>
          {middle}
          <Link href="/confidentialitate" target="_blank" className={LINK}>
            {t.report.consentPrivacy}
          </Link>
          {after}
        </span>
      </label>

      <div className="flex flex-col gap-3">
        <Button
          size="xl"
          className="w-full sm:w-auto sm:self-start"
          disabled={!agreed}
          onClick={onAccept}
        >
          {t.report.consentAccept}
        </Button>
        <p className="text-muted-foreground text-center text-xs leading-relaxed sm:text-left">
          {t.report.consentDelete}
        </p>
      </div>
    </div>
  );
}
