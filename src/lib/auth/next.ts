/**
 * Unde te duce conectarea: doar o cale de pe site-ul nostru, ca un link făcut
 * de altcineva să nu te trimită, cu sesiunea abia deschisă, pe alt domeniu.
 * „//host” și „/\host” ar fi alt site pentru browser.
 */
export function safeNext(value: string | null | undefined): string {
  return value && /^\/(?![/\\])/.test(value) ? value : "/harta";
}
