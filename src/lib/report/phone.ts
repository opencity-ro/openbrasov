import type { GeoPoint } from "./photo";

/**
 * Pozele trimise de pe telefon: calculatorul arată un cod QR cu un link de
 * unică folosință, telefonul încarcă poza prin el, iar serverul anunță
 * calculatorul pe un canal Realtime al cărui nume e partea secretă a linkului.
 */

/** Cât e bun un link de pe codul QR. */
export const PHONE_LINK_MINUTES = 10;

/** Numele evenimentului prin care serverul anunță calculatorul că a sosit o poză. */
export const PHONE_PHOTO_EVENT = "poza";

/**
 * Ce își spun calculatorul și telefonul pe același canal: telefonul întreabă cât
 * loc e, calculatorul spune câte poze mai încap și confirmă sau refuză fiecare
 * poză. Așa telefonul arată doar ce a ajuns cu adevărat în sesizare.
 */
export const PHONE_ASK_EVENT = "cere";
export const PHONE_ROOM_EVENT = "loc";
export const PHONE_TAKEN_EVENT = "primit";
export const PHONE_REFUSED_EVENT = "refuz";

/** Câte poze mai încap în sesizarea de pe calculator. */
export type PhoneRoomMessage = { free: number };
/**
 * Poza confirmată sau refuzată de calculator. La refuz, motivul: sesizarea e
 * plină sau poza n-a putut fi luată.
 */
export type PhoneReplyMessage = { name: string; reason?: "full" | "failed" };

/** Ce s-a întâmplat cu o poză trimisă, întrebat direct la server. */
export type PhonePhotoState = "waiting" | "taken" | "refused";

/** Ce află calculatorul despre poza sosită; poza însăși o ia separat, o singură dată. */
export type PhonePhotoMessage = {
  name: string;
  width: number;
  height: number;
  location: GeoPoint | null;
};

/** Partea secretă a linkului, care dă și numele canalului. */
export const phoneLinkId = (token: string) => token.split(".")[0] ?? "";

export const phoneChannel = (id: string) => `telefon-${id}`;
