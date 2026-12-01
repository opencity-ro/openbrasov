import { Download, MapPinned } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { DeleteAccount } from "@/components/profile/delete-account";
import { DisplayNameForm } from "@/components/profile/display-name-form";
import { SignInMethods } from "@/components/profile/sign-in-methods";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/messages";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: t.profilePage.title,
  robots: { index: false },
};

const JOINED = new Intl.DateTimeFormat("ro-RO", {
  month: "long",
  year: "numeric",
  timeZone: "Europe/Bucharest",
});

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/** Cardul unei părți din profil: titlu, o propoziție de context, conținutul. */
function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-border bg-card rounded-2xl border p-6 sm:p-7">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-muted-foreground mt-1 text-sm leading-relaxed">{description}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

/**
 * Profilul. E privat, deci se generează pentru fiecare om în parte; cine nu e
 * conectat ajunge la autentificare.
 */
export default async function ProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/autentificare");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_url, created_at")
    .eq("id", user.id)
    .single();

  const name = profile?.display_name ?? user.email?.split("@")[0] ?? t.profile.anonymous;
  const joined = JOINED.format(new Date(profile?.created_at ?? user.created_at));

  return (
    <>
      <SiteHeader />
      <main id="continut" className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <header className="flex items-center gap-5">
          <Avatar className="size-16 sm:size-20">
            {profile?.avatar_url && <AvatarImage src={profile.avatar_url} alt="" />}
            <AvatarFallback className="text-xl">{initials(name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <h1 className="font-display truncate text-3xl font-bold tracking-[-0.02em] sm:text-4xl">
              {name}
            </h1>
            <p className="text-muted-foreground mt-1 truncate text-sm">
              {user.email} · {t.profilePage.joined.replace("{date}", joined)}
            </p>
          </div>
        </header>

        <div className="mt-10 flex flex-col gap-5">
          <Panel title={t.profilePage.nameTitle} description={t.profilePage.nameBody}>
            <DisplayNameForm current={profile?.display_name ?? ""} />
          </Panel>

          <Panel title={t.profilePage.connectionsTitle} description={t.profilePage.connectionsBody}>
            <SignInMethods
              email={user.email ?? ""}
              google={user.identities?.some((identity) => identity.provider === "google") ?? false}
            />
          </Panel>

          <Panel title={t.profilePage.reportsTitle} description={t.profilePage.reportsBody}>
            <div className="border-border flex flex-col items-start gap-4 rounded-xl border border-dashed p-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-muted-foreground text-sm">{t.profilePage.reportsEmpty}</p>
              <Button asChild variant="outline" size="lg">
                <Link href="/harta">
                  <MapPinned aria-hidden="true" />
                  {t.profilePage.reportsCta}
                </Link>
              </Button>
            </div>
          </Panel>

          <Panel title={t.profilePage.dataTitle} description={t.profilePage.dataBody}>
            <Button asChild variant="outline" size="lg">
              {/* Legătură simplă: răspunsul vine ca fișier, deci pagina rămâne pe loc. */}
              <a href="/profil/date" download>
                <Download aria-hidden="true" />
                {t.profilePage.dataCta}
              </a>
            </Button>
          </Panel>

          <Panel title={t.profilePage.deleteTitle} description={t.profilePage.deleteBody}>
            <DeleteAccount email={user.email ?? ""} />
          </Panel>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
