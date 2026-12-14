"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import type { Pending } from "@/components/profile/welcome-form";
import { createClient } from "@/lib/supabase/client";

// Formularul (cu lista de nume interzise) se descarcă doar pentru cine chiar îl vede.
const WelcomeForm = dynamic(() =>
  import("@/components/profile/welcome-form").then((module) => module.WelcomeForm),
);

/**
 * Fereastra de bun venit, la prima intrare în cont: omul își confirmă numele
 * afișat. Cine vine cu Google are numele precompletat și doar îl confirmă; cine
 * vine cu codul sau linkul din email trebuie să-l scrie. Fereastra nu se poate
 * închide fără nume: e singurul lucru pe care îl cerem, iar fără el profilul
 * ar purta partea dinainte de „@" din adresa de email.
 *
 * Stă în layout și se uită singură, în browser, dacă e cazul să apară; paginile
 * rămân statice. Nu apare cât omul face o sesizare: numele îl scrie oricum la
 * semnătură, iar fereastra ar întrerupe drumul.
 */
export function WelcomeDialog() {
  const [pending, setPending] = useState<Pending | null>(null);
  const reporting = usePathname().startsWith("/sesizare/noua");

  useEffect(() => {
    const supabase = createClient();
    let checkedFor: string | null = null;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      if (!user) {
        checkedFor = null;
        setPending(null);
        return;
      }
      if (checkedFor === user.id) return;
      checkedFor = user.id;

      void supabase
        .from("profiles")
        .select("display_name, onboarded_at")
        .eq("id", user.id)
        .single()
        .then(({ data }) => {
          if (!data || data.onboarded_at || checkedFor !== user.id) return;
          const fromGoogle = user.app_metadata?.provider === "google";
          // Fără Google, numele salvat automat e partea din adresa de email: nu-l propunem.
          setPending({ name: fromGoogle ? (data.display_name ?? "") : "", fromGoogle });
        });
    });

    return () => subscription.unsubscribe();
  }, []);

  if (!pending || reporting) return null;
  return <WelcomeForm key={pending.name} pending={pending} onDone={() => setPending(null)} />;
}
