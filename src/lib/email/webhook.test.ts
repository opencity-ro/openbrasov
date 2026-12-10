import { createHmac } from "node:crypto";

import { describe, expect, it } from "vitest";

import { isSignedWebhook } from "./webhook";

const secret = `whsec_${Buffer.from("cheie de test").toString("base64")}`;
const now = 1_800_000_000_000;
const timestamp = String(now / 1000);
const payload = '{"type":"email.received"}';
const sign = (body: string) =>
  `v1,${createHmac("sha256", Buffer.from("cheie de test")).update(`msg_1.${timestamp}.${body}`).digest("base64")}`;

describe("semnătura webhookului", () => {
  it("primește livrarea semnată corect, și printre alte semnături", () => {
    const signature = `v1,altceva ${sign(payload)}`;
    expect(isSignedWebhook(payload, { id: "msg_1", timestamp, signature }, secret, now)).toBe(true);
  });

  it("respinge corpul schimbat, cheia greșită și livrarea veche", () => {
    const signature = sign(payload);
    expect(isSignedWebhook(`${payload} `, { id: "msg_1", timestamp, signature }, secret, now)).toBe(
      false,
    );
    expect(
      isSignedWebhook(payload, { id: "msg_1", timestamp, signature }, "whsec_YWx0YQ==", now),
    ).toBe(false);
    expect(
      isSignedWebhook(payload, { id: "msg_1", timestamp, signature }, secret, now + 600_000),
    ).toBe(false);
    expect(isSignedWebhook(payload, { id: "", timestamp, signature }, secret, now)).toBe(false);
  });
});
