"use server";

import { createPhoneLink } from "./phone-link";

/** Un link nou pentru codul QR. Nu scrie nimic nicăieri: e doar semnat. */
export async function startPhoneLink() {
  return createPhoneLink();
}
