import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LEGAL_CONTACT } from "@/components/site/legal-page";
import { t } from "@/lib/messages";
import { maskDisplayName } from "@/lib/profile/mask";

/** Câmpul stă cât să încapă un nume lung, nu toată lățimea. */
const ROW = "flex max-w-xl";

/**
 * Numele din cont, doar de citit: e prenumele și numele ales la prima
 * conectare și se schimbă doar la cerere, pe email, ca sesizările unui om să
 * rămână semnate la fel.
 */
export function DisplayNameForm({ current }: { current: string }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="displayName">{t.profilePage.nameLabel}</Label>
        <div className={ROW}>
          <Input
            id="displayName"
            value={current}
            readOnly
            aria-describedby="displayName-preview displayName-locked"
            className="bg-muted/40 h-11 min-w-0 flex-1 cursor-default"
          />
        </div>
      </div>
      <p id="displayName-preview" className="text-muted-foreground text-sm">
        {t.profilePage.previewLabel}{" "}
        <span className="bg-muted text-foreground rounded-md px-2 py-0.5 font-mono text-[0.8125rem] font-semibold">
          {maskDisplayName(current) ?? "—"}
        </span>
      </p>
      <p id="displayName-locked" className="text-muted-foreground text-sm">
        {t.profilePage.nameLocked}{" "}
        <a
          href={`mailto:${LEGAL_CONTACT}`}
          className="text-foreground font-medium underline underline-offset-4"
        >
          {LEGAL_CONTACT}
        </a>
        .
      </p>
    </div>
  );
}
