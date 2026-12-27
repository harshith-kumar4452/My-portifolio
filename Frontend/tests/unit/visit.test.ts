import { describe, expect, it } from "vitest";
import { arrive, browserOf, dayAt, deviceOf, remembered, sourceOf, Stay, type Memory } from "@/lib/visit";

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR, noon = Date.parse("2027-01-10T06:30:00Z"); // twelve o'clock in Hyderabad

describe("who is counted as a visitor", () => {
  it("counts a refresh, a second tab and a long evening once", () => {
    const first = arrive(null, noon);
    expect(first).toEqual({ memory: { day: "2027-01-10", at: noon, did: [] }, visit: true, gap: "new" });
    let { memory } = first;
    for (let t = noon + 5 * MIN; t < noon + 5 * HOUR; t += 20 * MIN) {
      const next = arrive({ ...memory, did: ["project maarg"] }, t);
      expect(next).toMatchObject({ visit: false, gap: null });
      expect(next.memory.did).toEqual(["project maarg"]);
      memory = next.memory;
    }
  });
  it("makes it another visit after half an hour, but the same visitor for the rest of the day", () => {
    const { memory } = arrive(null, noon), again = arrive({ ...memory, did: ["project maarg"] }, noon + 31 * MIN);
    expect(again).toMatchObject({ visit: true, gap: null });
    expect(again.memory.did).toEqual([]);
  });
  it("says how many days ago the last visit was, and no more than that", () => {
    const { memory } = arrive(null, noon);
    expect(arrive(memory, noon + DAY).gap).toBe("1");
    expect(arrive(memory, noon + 12 * HOUR + MIN).gap).toBe("1"); // just after midnight there
    expect(arrive(memory, noon + 45 * DAY)).toMatchObject({ visit: true, gap: "45", memory: { day: "2027-02-24" } });
  });
  it("does not start again when a clock is put back or somebody has changed what is remembered", () => {
    const { memory } = arrive(null, noon), back = arrive(memory, noon - 3 * DAY);
    expect(back).toMatchObject({ visit: true, gap: null, memory: { day: "2027-01-10" } });
    for (const text of [null, "", "{", "5", "null", '{"day":"x","at":1,"did":[]}', '{"day":"2027-01-10","at":"1","did":[]}', '{"day":"2027-01-10","at":1}']) expect(remembered(text)).toBeNull();
    expect(remembered(JSON.stringify(memory))).toEqual(memory);
  });
  it("keeps the days of Hyderabad", () => {
    expect([dayAt(Date.parse("2027-01-10T18:29:00Z")), dayAt(Date.parse("2027-01-10T18:31:00Z"))]).toEqual(["2027-01-10", "2027-01-11"]);
  });

  it("adds up to the right number of visitors for any days, from the sums alone", () => {
    // Three hundred people come on random days. What the server keeps are sums; the truth is worked out from the people.
    let seed = 7;
    const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647), people: string[][] = [], sums = new Map<string, number>(), start = Date.parse("2027-01-01T00:00:00Z");
    for (let p = 0; p < 300; p++) {
      const often = random() ** 3, days: string[] = [];
      let memory: Memory | null = null;
      for (let d = 0; d < 120; d++) for (let visit = 0; visit < 2; visit++) if (random() < often * 0.4) {
        const now = start + d * DAY + (visit ? 11 : 5) * HOUR, a = arrive(memory, now);
        memory = a.memory; days.push(dayAt(now));
        if (a.gap) sums.set(`${dayAt(now)} ${a.gap}`, (sums.get(`${dayAt(now)} ${a.gap}`) ?? 0) + 1);
      }
      people.push(days);
    }
    const between = (a: string, b: string) => [...sums].reduce((n, [key, times]) => {
      const [day, gap] = key.split(" ");
      return day >= a && day <= b && (gap === "new" || Number(gap) > (Date.parse(day) - Date.parse(a)) / DAY) ? n + times : n;
    }, 0);
    for (const [from, length] of [[0, 1], [0, 120], [30, 7], [31, 30], [60, 60], [119, 1], [47, 13]]) {
      const a = new Date(start + from * DAY).toISOString().slice(0, 10), b = new Date(start + (from + length - 1) * DAY).toISOString().slice(0, 10);
      const truth = people.filter((days) => days.some((d) => d >= a && d <= b)).length;
      expect(between(a, b), `${a} to ${b}`).toBe(truth);
      if (length > 5) expect(truth).toBeGreaterThan(20);
    }
  });
});

describe("how long somebody stays", () => {
  it("counts reading, but not a page left open", () => {
    const stay = new Stay(0);
    stay.touch(10_000); stay.touch(55_000);
    expect(stay.take()).toBe(55);
    stay.touch(55_000 + 40 * MIN); // back from lunch
    expect(stay.take()).toBe(60);
    stay.resume(10 * HOUR); stay.touch(10 * HOUR + 1500);
    expect(stay.take()).toBe(1);
    stay.touch(10 * HOUR + 2100);
    expect(stay.take()).toBe(1); // the half second was not lost
    stay.touch(0);
    expect(stay.take()).toBe(0);
  });
});

describe("where somebody comes from", () => {
  it.each([
    ["", "", "direct"], ["https://site.test/projects/maarg", "", "direct"], ["https://www.site.test/", "", "direct"], ["not an address", "", "direct"],
    ["https://www.linkedin.com/", "", "linkedin"], ["https://lnkd.in/abc", "", "linkedin"], ["android-app://com.linkedin.android/", "", "linkedin"], ["https://github.com/", "", "github"],
    ["https://www.google.co.in/", "", "google"], ["https://mail.google.com/", "", "gmail"], ["https://t.co/x", "", "x"], ["https://l.instagram.com/", "", "instagram"], ["https://web.whatsapp.com/", "", "whatsapp"],
    ["https://hackathon.example.org/list", "", "hackathon.example.org"], ["https://notgithub.com/", "", "notgithub.com"], ["https://box.com/", "", "box.com"],
    ["https://www.linkedin.com/", "?from=resume", "resume"], ["", "?utm_source=Newsletter", "newsletter"], ["", "?from=<script>", "direct"], ["", `?from=${"x".repeat(80)}`, "direct"],
  ])("%s %s is %s", (referrer, search, source) => { expect(sourceOf(referrer, search, "site.test")).toBe(source); });
});

it("knows a phone from a computer, and the common browsers", () => {
  expect([deviceOf(true, 390, 844), deviceOf(true, 844, 390), deviceOf(true, 820, 1180), deviceOf(false, 1440, 900)]).toEqual(["phone", "phone", "tablet", "computer"]);
  const like = "Mozilla/5.0 (X) AppleWebKit/537.36 (KHTML, like Gecko)";
  expect([`${like} Chrome/140.0 Safari/537.36`, `${like} Chrome/140.0 Safari/537.36 Edg/140.0`, `${like} Chrome/140 Safari/537.36 OPR/120`, `${like} SamsungBrowser/27.0 Chrome/125 Mobile Safari/537.36`,
    "Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1", "Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (Windows NT 10.0; rv:140.0) Gecko/20100101 Firefox/140.0", ""].map(browserOf)).toEqual(["chrome", "edge", "opera", "samsung", "safari", "chrome", "firefox", "other"]);
});
