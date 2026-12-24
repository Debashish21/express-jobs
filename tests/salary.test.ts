import { describe, expect, it } from "vitest";
import { statedSalary } from "@/lib/ingest/salary";

const pay = (min: number, max: number, per?: "year" | "month", currency = "INR") => {
  const s = statedSalary({ min, max, currency, per });
  return s && [s.minLpa, s.maxLpa];
};

describe("statedSalary (amounts as recruiters really typed them on Keka)", () => {
  it("reads rupees a year, lakh, and rupees a month", () => {
    expect(pay(1_200_000, 1_600_000, "year")).toEqual([12, 16]);
    expect(pay(282_000, 400_000)).toEqual([2.8, 4]);
    expect(pay(2.82, 4.2, "year")).toEqual([2.8, 4.2]);
    expect(pay(19_700, 26_000)).toEqual([2.4, 3.1]);
    expect(pay(35_000, 50_000, "month")).toEqual([4.2, 6]);
  });
  it("says when the figure was monthly", () => {
    expect(statedSalary({ min: 20_000, max: 25_000, currency: "INR", per: "month" })?.structure).toBe("₹20,000–₹25,000 a month");
  });
  it("leaves out anything unclear", () => {
    expect(pay(0, 0, "year")).toBeNull();
    expect(pay(2.82, 400_000)).toBeNull(); // mixed units
    expect(pay(19_700, 26_000, "year")).toBeNull(); // labelled yearly, looks monthly
    expect(pay(500, 900)).toBeNull();
    expect(pay(3, 30)).toBeNull(); // too wide to mean anything
    expect(pay(1_600_000, 1_200_000)).toBeNull();
    expect(pay(100_000, 150_000, "year", "USD")).toBeNull();
  });
});
