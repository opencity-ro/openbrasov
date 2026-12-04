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
