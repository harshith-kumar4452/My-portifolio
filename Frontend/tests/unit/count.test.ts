import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bundled } from "@/lib/content/bundled";
import type { Told } from "@/lib/count";

/** The counting inside the page, with a browser made of what it touches. */
type Shape = { nav?: object; referrer?: string; search?: string; storage?: Partial<Storage> };
let store: Map<string, string>, sent: Told[][], heard: Map<string, () => void>;

async function load({ nav = {}, referrer = "", search = "", storage }: Shape = {}) {
  vi.resetModules(); // the page is loaded again
  heard = new Map();
  const listen = (name: string, f: () => void) => { heard.set(name, f); };
  const document = { visibilityState: "visible", referrer, addEventListener: listen, removeEventListener: () => {} };
  vi.stubGlobal("navigator", { sendBeacon: (_: string, body: string) => { sent.push(JSON.parse(body).events); return true; }, ...nav });
  vi.stubGlobal("localStorage", storage ?? { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  vi.stubGlobal("document", document);
  vi.stubGlobal("location", { search, hostname: "site.test" });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("screen", { width: 1440, height: 900 });
  vi.stubGlobal("addEventListener", listen);
  vi.stubGlobal("removeEventListener", () => {});
  const counting = await import("@/lib/count");
  return { ...counting, hide: (hidden = true) => { document.visibilityState = hidden ? "hidden" : "visible"; heard.get("visibilitychange")?.(); }, touch: () => heard.get("scroll")!() };
}
const all = () => sent.flat().map(([event, subject, times]) => [event, subject, times > 1 ? times : ""].filter(Boolean).join(" "));

beforeEach(() => { store = new Map(); sent = []; vi.useFakeTimers({ now: Date.parse("2027-01-10T06:30:00Z") }); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("counting in the page", () => {
  it("tells of the visit once, and of a refresh and a second tab not at all", async () => {
    const page = await load({ referrer: "https://www.linkedin.com/" });
    page.startCounting();
    page.count("view", "home");
    page.countOnce("project", "maarg"); page.countOnce("project", "maarg");
    expect(sent).toEqual([]);
    vi.advanceTimersByTime(8000);
    expect(all()).toEqual(["visit", "visitor new", "source linkedin", "device computer", "view home", "project maarg"]);
    const again = await load();
    again.startCounting();
    again.count("view", "home"); again.countOnce("project", "maarg"); again.countOnce("project", "wanderly");
    vi.advanceTimersByTime(8000);
    expect(all().slice(6)).toEqual(["view home", "project wanderly"]);
  });

  it("begins another visit after a long rest, without a second visitor on that day", async () => {
    const page = await load();
    page.startCounting();
    page.countOnce("project", "maarg");
    vi.advanceTimersByTime(8000);
    sent = [];
    vi.advanceTimersByTime(40 * 60_000);
    page.touch();
    page.countOnce("project", "maarg");
    vi.advanceTimersByTime(8000);
    expect(all().filter((x) => !x.startsWith("seconds"))).toEqual(["visit", "source direct", "device computer", "project maarg"]);
    vi.advanceTimersByTime(3 * 864e5);
    sent = [];
    page.touch();
    vi.advanceTimersByTime(8000);
    expect(all()).toContain("visitor 3");
  });

  it("sends what is left when the page is left, with the time that was really spent", async () => {
    const page = await load();
    page.startCounting();
    for (let i = 0; i < 9; i++) { vi.advanceTimersByTime(5000); page.touch(); }
    sent = [];
    page.count("question");
    vi.advanceTimersByTime(4000);
    page.hide();
    expect(all()).toEqual(["question", expect.stringMatching(/^seconds \d+$/)]);
    const seconds = (list: string[]) => list.reduce((n, x) => n + Number(/^seconds (\d+)/.exec(x)?.[1] ?? 0), 0);
    expect(seconds(all())).toBeLessThanOrEqual(49);
    sent = [];
    vi.advanceTimersByTime(3600_000); // an hour in another tab
    page.hide(false); vi.advanceTimersByTime(3000); page.hide();
    expect(seconds(all())).toBe(3);
  });

  it("splits a long list into messages that the server takes", async () => {
    const page = await load();
    page.startCounting();
    for (let i = 0; i < 90; i++) page.count("question");
    page.hide();
    expect(sent.map((x) => x.length)).toEqual([40, 40, 14]);
  });

  it.each([
    ["does not want to be tracked", { nav: { doNotTrack: "1" } }], ["sends the global privacy signal", { nav: { globalPrivacyControl: true } }], ["is steered by a program", { nav: { webdriver: true } }],
    ["keeps nothing", { storage: { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); } } }], ["is full", { storage: { getItem: () => null, setItem: () => { throw new Error("quota"); } } }],
  ])("counts nothing in a browser that %s", async (_, shape) => {
    const page = await load(shape as Shape);
    page.startCounting()();
    page.startCounting();
    page.count("view", "home"); page.countOnce("project", "maarg");
    vi.advanceTimersByTime(20_000);
    page.hide();
    expect(sent).toEqual([]);
  });

  it("never disturbs the page when sending fails", async () => {
    const page = await load({ nav: { sendBeacon: () => { throw new Error("blocked"); } } });
    page.startCounting();
    expect(() => { page.count("view", "home"); vi.advanceTimersByTime(9000); page.countOnce("project", "maarg"); page.hide(); }).not.toThrow();
  });
});

describe("links that are counted", async () => {
  const { hit, watched } = await import("@/lib/count"), links = watched(bundled), { profile: p, projects } = bundled;
  const maarg = projects.find((x) => x.id === "maarg")!, wanderly = projects.find((x) => x.id === "wanderly")!;
  it("are told apart, also when one address begins like another", () => {
    const what = (href: string) => hit(links, href)?.slice(1).join(" ").trim();
    expect(what(p.github)).toBe("link github");
    expect(what(`${p.github}/something-else`)).toBe("link github");
    expect(what(maarg.code!)).toBe("code maarg");
    expect(what(`${maarg.code}/blob/HEAD/README.md`)).toBe("code maarg");
    expect(what(wanderly.live!)).toBe("demo wanderly");
    expect(what(`mailto:${p.email}?subject=Hello`)).toBe("link email");
    expect(what(p.resume)).toBe("resume");
    for (const other of ["", "#work", "/projects/maarg", "https://example.com/", `${maarg.code}-other-project-of-somebody`.replace(p.github, "https://github.com/somebody")]) expect(what(other)).toBeUndefined();
  });
});
