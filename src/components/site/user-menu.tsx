"use client";

import type { User } from "@supabase/supabase-js";
import { House, LogIn, LogOut, Map as MapIcon, Menu, User as UserIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { signOut } from "@/lib/auth/actions";
import { clearPendingLogin } from "@/lib/auth/pending-login";
import { t } from "@/lib/messages";
import { PROFILE_UPDATED_EVENT } from "@/lib/profile/events";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type Account =
  | { status: "loading" }
  | { status: "guest" }
  | { status: "user"; name: string; email: string; avatar: string | null };

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function toAccount(user: User | null | undefined): Account {
  if (!user) return { status: "guest" };
  const meta = user.user_metadata ?? {};
  const name: string =
    meta.full_name ?? meta.name ?? user.email?.split("@")[0] ?? t.profile.anonymous;
  return { status: "user", name, email: user.email ?? "", avatar: meta.avatar_url ?? null };
}

/**
 * Contul din antet, citit în browser.
 *
 * Pe server, citirea cookie-ului de sesiune făcea fiecare pagină să fie generată
 * din nou la fiecare click. Aici sesiunea se citește local, fără nicio cerere,
 * iar paginile rămân statice și se deschid instant. Ce se afișează e doar
 * pentru ochi: orice acțiune pe cont se verifică tot pe server.
 */
function useAccount(): Account {
  const [account, setAccount] = useState<Account>({ status: "loading" });

  useEffect(() => {
    const supabase = createClient();
    // Primul eveniment vine imediat, cu sesiunea din cookie; următoarele, la
    // conectare, deconectare sau reîmprospătarea tokenului.
    let latest: string | null = null;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      setAccount(toAccount(user));
      latest = user?.id ?? null;
      if (!user) return;

      // Numele ales în profil bate numele din contul Google. Îl citim după ce
      // știm cine e omul; până atunci rămâne cel din cont.
      void supabase
        .from("profiles")
        .select("display_name, avatar_url")
        .eq("id", user.id)
        .single()
        .then(({ data }) => {
          if (!data || latest !== user.id) return;
          setAccount((current) =>
            current.status === "user"
              ? {
                  ...current,
                  name: data.display_name ?? current.name,
                  avatar: data.avatar_url ?? current.avatar,
                }
              : current,
          );
        });
    });

    // Profilul anunță numele nou după salvare, ca meniul să nu aștepte reîncărcarea.
    const onRenamed = (event: Event) => {
      const name = (event as CustomEvent<{ name: string }>).detail.name;
      setAccount((current) => (current.status === "user" ? { ...current, name } : current));
    };
    window.addEventListener(PROFILE_UPDATED_EVENT, onRenamed);

    return () => {
      subscription.unsubscribe();
      window.removeEventListener(PROFILE_UPDATED_EVENT, onRenamed);
    };
  }, []);

  return account;
}

function AccountAvatar({
  account,
  className,
}: {
  account: Extract<Account, { status: "user" }>;
  className?: string;
}) {
  return (
    <Avatar className={className}>
      {account.avatar && <AvatarImage src={account.avatar} alt="" />}
      <AvatarFallback>{initials(account.name)}</AvatarFallback>
    </Avatar>
  );
}

/** La ieșire se uită și conectarea începută în filă, dacă a rămas vreuna. */
function SignOutForm({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <form action={signOut} onSubmit={clearPendingLogin} className={className}>
      {children}
    </form>
  );
}

/**
 * Partea de cont a antetului. Pe ecran lat: avatarul cu meniul lui sau
 * „Autentificare". Pe telefon: un singur buton de meniu, care deschide un panol
 * cu contul și paginile, ca antetul să rămână aerisit.
 */
export function HeaderAccount() {
  const account = useAccount();
  return (
    <>
      <div className="hidden sm:flex">
        <DesktopAccount account={account} />
      </div>
      <div className="flex sm:hidden">
        <MobileMenu account={account} />
      </div>
    </>
  );
}

function DesktopAccount({ account }: { account: Account }) {
  if (account.status === "loading") {
    return <Skeleton aria-hidden="true" className="h-11 w-36 rounded-xl" />;
  }

  if (account.status === "guest") {
    return (
      <Button asChild variant="outline" size="xl">
        <Link href="/autentificare">
          <LogIn aria-hidden="true" />
          {t.nav.signIn}
        </Link>
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-xl" aria-label={t.profile.account}>
          <AccountAvatar account={account} className="size-8" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="flex flex-col gap-0.5">
          <span className="truncate font-medium">{account.name}</span>
          <span className="text-muted-foreground truncate text-xs font-normal">
            {account.email}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/profil">
            <UserIcon aria-hidden="true" />
            {t.nav.profile}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <SignOutForm className="w-full">
            <button type="submit" className="flex w-full items-center gap-2">
              <LogOut aria-hidden="true" />
              {t.nav.signOut}
            </button>
          </SignOutForm>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const PAGES = [
  { href: "/", label: t.nav.home, Icon: House },
  { href: "/harta", label: t.nav.map, Icon: MapIcon },
] as const;

function MenuLink({
  href,
  label,
  Icon,
  active,
}: {
  href: string;
  label: string;
  Icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  active: boolean;
}) {
  return (
    <SheetClose asChild>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "focus-visible:ring-ring/50 flex h-12 items-center gap-3 rounded-xl px-3 text-base font-medium transition-colors outline-none focus-visible:ring-3",
          active ? "bg-muted text-foreground" : "text-foreground/80 hover:bg-muted",
        )}
      >
        <Icon className="size-5" aria-hidden />
        {label}
      </Link>
    </SheetClose>
  );
}

function MobileMenu({ account }: { account: Account }) {
  const pathname = usePathname();

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon-xl" aria-label={t.nav.openMenu}>
          <Menu className="size-5" aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent aria-describedby={undefined}>
        <div className="border-border flex h-16 shrink-0 items-center border-b px-5">
          <SheetTitle>{t.nav.menu}</SheetTitle>
        </div>

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4">
          {account.status === "loading" && <Skeleton className="h-16 rounded-2xl" />}

          {account.status === "guest" && (
            <SheetClose asChild>
              <Button asChild size="xl" className="w-full">
                <Link href="/autentificare">
                  <LogIn aria-hidden="true" />
                  {t.nav.signIn}
                </Link>
              </Button>
            </SheetClose>
          )}

          {account.status === "user" && (
            <div className="bg-muted/60 flex items-center gap-3 rounded-2xl p-3">
              <AccountAvatar account={account} className="size-11" />
              <div className="min-w-0">
                <p className="truncate font-semibold">{account.name}</p>
                <p className="text-muted-foreground truncate text-sm">{account.email}</p>
              </div>
            </div>
          )}

          <nav aria-label={t.nav.menu} className="flex flex-col gap-1">
            {PAGES.map((page) => (
              <MenuLink key={page.href} {...page} active={pathname === page.href} />
            ))}
            {account.status === "user" && (
              <MenuLink
                href="/profil"
                label={t.nav.profile}
                Icon={UserIcon}
                active={pathname === "/profil"}
              />
            )}
          </nav>
        </div>

        <div className="border-border flex shrink-0 flex-col gap-3 border-t px-5 py-4">
          {account.status === "user" && (
            <SignOutForm>
              <Button type="submit" variant="outline" size="xl" className="w-full">
                <LogOut aria-hidden="true" />
                {t.nav.signOut}
              </Button>
            </SignOutForm>
          )}
          <p className="text-muted-foreground flex gap-4 text-sm">
            <SheetClose asChild>
              <Link
                href="/termeni"
                className="hover:text-foreground underline-offset-4 hover:underline"
              >
                {t.footer.terms}
              </Link>
            </SheetClose>
            <SheetClose asChild>
              <Link
                href="/confidentialitate"
                className="hover:text-foreground underline-offset-4 hover:underline"
              >
                {t.footer.privacy}
              </Link>
            </SheetClose>
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
