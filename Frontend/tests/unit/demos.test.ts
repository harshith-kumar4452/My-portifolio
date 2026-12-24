import { describe, expect, it } from "vitest";
import { POLICIES, priceOfDelay, type Shipment } from "@/lib/demos/delay";
import { answer, PLACES, search } from "@/lib/demos/intent";
import { compare, metresBetween, placeAt } from "@/lib/demos/nearby";
import { changedCharacters, fingerprint } from "@/lib/demos/tamper";

const parcel: Shipment = { policy: "business", hours: 24, priority: 0, cascade: 0, penalty: 100 };

describe("Maarg: the price of delay", () => {
  it("costs the agreed penalty when nothing is urgent, and three times it at the hottest", () => {
    expect(priceOfDelay(parcel)).toMatchObject({ temperature: 0, zone: "Cold", perHour: 100 });
    expect(priceOfDelay({ ...parcel, hours: -12, priority: 2, cascade: 5 })).toMatchObject({ temperature: 100, zone: "Hot", perHour: 300 });
  });
  it("climbs slowly a day out and steeply near the deadline", () => {
    const at = (hours: number) => priceOfDelay({ ...parcel, hours }).temperature;
    expect(at(12)).toBeCloseTo(10); // a quarter of the 40 points, halfway there
    expect(at(0)).toBeCloseTo(40);
    expect(at(1) - at(2)).toBeGreaterThan(at(22) - at(23));
  });
  it("lets every policy reach the full range", () => {
    for (const p of POLICIES) expect(p.base + p.time + p.delay + p.cascade).toBe(100);
  });
});

describe("GenSathi: is it already reported?", () => {
  const corner = { lat: 17.4, lng: 78.4 };
  const at = (e: number, n: number, open = true) => ({ ...placeAt(corner, e, n), id: `${e}`, title: "Pothole", open });
  it("measures real metres", () => {
    expect(metresBetween(placeAt(corner, 0, 0), placeAt(corner, 300, 400))).toBeCloseTo(500, 0);
    // Hyderabad to Delhi is about 1,250 km.
    expect(metresBetween({ lat: 17.385, lng: 78.4867 }, { lat: 28.6139, lng: 77.209 }) / 1000).toBeCloseTo(1255, -1);
  });
  it("warns under 150 metres, and ignores closed reports", () => {
    expect(compare(at(0, 0), [at(149, 0)]).duplicate).toBeTruthy();
    expect(compare(at(0, 0), [at(151, 0)]).duplicate).toBeUndefined();
    expect(compare(at(0, 0), [at(20, 0, false)]).duplicate).toBeUndefined();
  });
});

describe("AgriChain: has the record changed?", () => {
  const batch = { batchId: "B1", cropName: "Tomato", location: "Nashik", harvestDate: "2025-10-04", quantity: 500, farmerId: "F1" };
  it("gives the same fingerprint for the same record, whatever order the fields arrive in", () => {
    expect(fingerprint(batch)).toMatch(/^0x[0-9a-f]{64}$/);
    expect(fingerprint({ farmerId: "F1", quantity: 500, harvestDate: "2025-10-04", location: "Nashik", cropName: "Tomato", batchId: "B1" })).toBe(fingerprint(batch));
  });
  it("changes almost completely for one kilogram", () => {
    expect(changedCharacters(fingerprint(batch), fingerprint({ ...batch, quantity: 501 }))).toBeGreaterThan(45);
  });
});

describe("Wanderly: an answer only from the guide", () => {
  it("finds the right kind of place", () => {
    expect(PLACES).toBeGreaterThan(60);
    expect(search("desert fort").map((h) => h.place)).toContain("Jaisalmer");
    expect(search("beaches", "Goa").every((h) => h.state === "Goa")).toBe(true);
  });
  it("chooses the tool from the words", () => {
    expect(answer("plan 5 days in Kerala from Karnataka")).toMatchObject({ tool: "plan", reply: expect.stringContaining("5-day start for Kerala") });
    expect(answer("best time to visit Ladakh")).toMatchObject({ tool: "state-facts", reply: expect.stringContaining("June to September") });
    expect(answer("hello!").tool).toBe("greeting");
  });
  it("admits what it does not know", () => {
    expect(answer("pizza in New York")).toMatchObject({ hits: [], reply: expect.stringContaining("could not find") });
  });
});
