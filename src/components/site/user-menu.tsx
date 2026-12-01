"use client";

import type { User } from "@supabase/supabase-js";
import { LogIn, LogOut, User as UserIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { PROFILE_UPDATED_EVENT } from "@/components/profile/display-name-form";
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
import { Skeleton } from "@/components/ui/skeleton";
import { signOut } from "@/lib/auth/actions";
import { clearPendingLogin } from "@/lib/auth/pending-login";
import { t } from "@/lib/messages";
import { createClient } from "@/lib/supabase/client";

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
export function UserMenu() {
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

  if (account.status === "loading") {
    return <Skeleton aria-hidden="true" className="h-11 w-14 rounded-xl sm:w-36" />;
  }

  if (account.status === "guest") {
    return (
      <Button asChild variant="outline" size="xl">
        <Link href="/autentificare" aria-label={t.nav.signIn}>
          <LogIn aria-hidden="true" />
          <span className="hidden sm:inline">{t.nav.signIn}</span>
        </Link>
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-xl" aria-label={t.profile.account}>
          <Avatar className="size-8">
            {account.avatar && <AvatarImage src={account.avatar} alt="" />}
            <AvatarFallback>{initials(account.name)}</AvatarFallback>
          </Avatar>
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
          {/* La ieșire se uită și conectarea începută în filă, dacă a rămas vreuna. */}
          <form action={signOut} onSubmit={clearPendingLogin} className="w-full">
            <button type="submit" className="flex w-full items-center gap-2">
              <LogOut aria-hidden="true" />
              {t.nav.signOut}
            </button>
          </form>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
