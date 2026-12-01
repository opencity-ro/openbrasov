"use client";

import { Loader2, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { GoogleIcon } from "@/components/icons/google";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/messages";
import { disconnectGoogle } from "@/lib/profile/actions";
import { createClient } from "@/lib/supabase/client";

function Method({
  icon,
  title,
  detail,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  detail: string;
  children?: React.ReactNode;
}) {
  return (
    <li className="flex items-center gap-3 p-4">
      <span className="bg-muted grid size-10 shrink-0 place-items-center rounded-xl">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{title}</p>
        <p className="text-muted-foreground text-sm leading-snug break-words">{detail}</p>
      </div>
      {children}
    </li>
  );
}

/**
 * Cum poate intra omul în cont. Emailul merge mereu; Google apare ca legat sau
 * nu, cu deconectarea la îndemână. Legarea se face singură, la prima intrare cu
 * Google pe aceeași adresă, deci nu are buton.
 */
export function SignInMethods({ email, google }: { email: string; google: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const disconnect = () =>
    startTransition(async () => {
      const result = await disconnectGoogle();
      if (result.status === "error") {
        toast.error(result.message ?? t.profilePage.googleFailed);
        return;
      }
      // Sesiunea din browser încă poartă poza și numele de la Google; una nouă le pierde.
      await createClient().auth.refreshSession();
      toast.success(t.profilePage.googleDisconnected);
      router.refresh();
    });

  return (
    <ul className="border-border divide-border divide-y rounded-xl border">
      <Method
        icon={<Mail className="size-5" aria-hidden="true" />}
        title={t.profilePage.emailMethod}
        detail={`${t.profilePage.emailMethodHint} · ${email}`}
      >
        <Badge variant="secondary">{t.profilePage.emailActive}</Badge>
      </Method>
      <Method
        icon={<GoogleIcon className="size-5" />}
        title={t.profilePage.googleMethod}
        detail={
          google
            ? `${t.profilePage.googleConnected} · ${email}`
            : t.profilePage.googleNotConnectedHint
        }
      >
        {google && (
          <Button variant="outline" size="lg" disabled={pending} onClick={disconnect}>
            {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
            {pending ? t.profilePage.googleDisconnecting : t.profilePage.googleDisconnect}
          </Button>
        )}
      </Method>
    </ul>
  );
}
