"use client";

import { Loader2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { clearPendingLogin } from "@/lib/auth/pending-login";
import { deleteConfirmError } from "@/lib/forms/messages";
import { useField } from "@/lib/forms/use-field";
import { t } from "@/lib/messages";
import { deleteAccount, type DeleteAccountState } from "@/lib/profile/actions";
import { createClient } from "@/lib/supabase/client";

const initialState: DeleteAccountState = { status: "idle" };

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="destructive" size="xl" className="text-sm" disabled={pending}>
      {pending ? (
        <Loader2 className="animate-spin" aria-hidden="true" />
      ) : (
        <Trash2 aria-hidden="true" />
      )}
      {pending ? t.profilePage.deleting : t.profilePage.deleteSubmit}
    </Button>
  );
}

/**
 * Ștergerea contului, în doi pași: butonul deschide o fereastră în care omul
 * scrie adresa contului. Așa nu se poate șterge nimic dintr-un click scăpat.
 */
export function DeleteAccount({ email }: { email: string }) {
  // Fiecare deschidere pornește cu formularul gol; cheia nouă îl reface.
  const [round, setRound] = useState(0);

  return (
    <Dialog onOpenChange={(open) => open && setRound((value) => value + 1)}>
      <DialogTrigger asChild>
        <Button variant="destructive" size="lg">
          <Trash2 aria-hidden="true" />
          {t.profilePage.deleteCta}
        </Button>
      </DialogTrigger>
      <DeleteForm key={round} email={email} />
    </Dialog>
  );
}

function DeleteForm({ email }: { email: string }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(deleteAccount, initialState);
  const confirm = useField((value) => deleteConfirmError(value, email));
  const inputRef = useRef<HTMLInputElement>(null);

  const { setServerError } = confirm;
  useEffect(() => {
    if (state.status === "error" && state.message) setServerError(state.message);
    if (state.status !== "deleted") return;
    // Serverul a scos deja cookie-urile; ieșirea locală anunță antetul și restul paginii.
    clearPendingLogin();
    void createClient()
      .auth.signOut({ scope: "local" })
      .finally(() => {
        toast.success(t.profilePage.deleted);
        router.replace("/");
      });
  }, [state, setServerError, router]);

  return (
    <DialogContent
      showCloseButton={!pending}
      onEscapeKeyDown={(event) => pending && event.preventDefault()}
      onInteractOutside={(event) => pending && event.preventDefault()}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        inputRef.current?.focus();
      }}
    >
      <DialogHeader>
        <DialogTitle>{t.profilePage.deleteDialogTitle}</DialogTitle>
        <DialogDescription>{t.profilePage.deleteDialogBody}</DialogDescription>
      </DialogHeader>

      <form
        action={formAction}
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          if (!confirm.reveal()) {
            event.preventDefault();
            inputRef.current?.focus();
          }
        }}
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="delete-confirm" className="leading-snug">
            {t.profilePage.deleteConfirmLabel}
          </Label>
          <Input
            ref={inputRef}
            id="delete-confirm"
            name="confirm"
            type="email"
            inputMode="email"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={email}
            value={confirm.value}
            onChange={(event) => confirm.setValue(event.target.value)}
            onBlur={confirm.onBlur}
            aria-invalid={confirm.error ? true : undefined}
            aria-describedby={confirm.error ? "delete-confirm-error" : undefined}
            className="h-11"
          />
          {confirm.error && (
            <p id="delete-confirm-error" role="alert" className="text-destructive text-sm">
              {confirm.error}
            </p>
          )}
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button
              type="button"
              variant="outline"
              size="xl"
              className="text-sm"
              disabled={pending}
            >
              {t.profilePage.deleteCancel}
            </Button>
          </DialogClose>
          <SubmitButton />
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
