import { describe, expect, it } from "vitest";
import { soundForTransaction } from "./SoundDirector";
import { UX } from "../data/ux";

const t = (over: object) => ({ id: "x", from: "p1", to: "BANK", amount: 10, reason: { he: "", en: "" }, ...over });

describe("which sound each money transfer makes", () => {
  it("knows the main events", () => {
    expect(soundForTransaction(t({ from: "BANK", to: "p1", reason: UX.goSalary }))).toBe("passStart");
    expect(soundForTransaction(t({ reason: { he: "", en: "Property purchase – Akko" }, propertyId: "akko" }))).toBe("purchase");
    expect(soundForTransaction(t({ reason: { he: "", en: "Auction win – Akko" }, propertyId: "akko" }))).toBe("gavel");
    expect(soundForTransaction(t({ to: "p2", reason: { he: "", en: "Rent – Akko" }, propertyId: "akko" }))).toBe("coin");
    expect(soundForTransaction(t({ from: "BANK", to: "p1", reason: { he: "", en: "SHABBAT SHOPPING" } }))).toBe("shabbat");
    expect(soundForTransaction(t({ from: "p2", to: "p1", reason: { he: "", en: "SIMCHA!" } }))).toBe("simcha");
    expect(soundForTransaction(t({ reason: { he: "", en: "You filled the tzedakah box. Give 30" } }))).toBe("tzedakah");
  });
  it("stays quiet for ordinary bills", () => {
    expect(soundForTransaction(t({ reason: { he: "", en: "Parking ticket. Pay 30." } }))).toBeUndefined();
  });
});
