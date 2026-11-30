import type { Metadata } from "next";
import { Suspense } from "react";

import { SignInForm } from "@/components/auth/sign-in-form";
import { LogoMark } from "@/components/brand/logo";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { t } from "@/lib/messages";

export const metadata: Metadata = {
  title: t.auth.title,
  description: t.auth.subtitle,
};

export default function SignInPage() {
  return (
    <>
      <SiteHeader />
      <main id="continut" className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
        <div className="bg-card border-border w-full max-w-md rounded-2xl border p-6 shadow-sm sm:p-8">
          <LogoMark size={40} className="mb-6" />
          {/* Eroarea vine în adresă (`?eroare=`), deci formularul o citește în browser. */}
          <Suspense>
            <SignInForm />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
