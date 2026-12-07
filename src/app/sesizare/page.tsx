import { permanentRedirect } from "next/navigation";

/** Sesizarea nouă stă la `/sesizare/noua`; adresa scurtă duce acolo. */
export default function ReportPage() {
  permanentRedirect("/sesizare/noua");
}
