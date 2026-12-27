/**
 * Finding, changing and comparing things inside the draft. A place in it is written "projects.2.name".
 */
type Item = Record<string, unknown>;
const steps = (at: string) => at.split(".");
const isItem = (v: unknown): v is Item => !!v && typeof v === "object" && !Array.isArray(v);

export const get = (root: unknown, at: string): unknown => steps(at).reduce<unknown>((v, key) => (v && typeof v === "object" ? (v as Item)[key] : undefined), root);

/** Rows keep the same key while they are edited or moved, so that what is open or has the focus stays that way. */
const keys = new WeakMap<object, string>();
let made = 0;
export const keyOf = (item: object) => {
  if (!keys.has(item)) keys.set(item, `row-${++made}`);
  return keys.get(item)!;
};

/** The same content with one place changed. Undefined takes a field away. Everything on the way there is copied, nothing is altered. */
export function put<T>(root: T, at: string, value: unknown): T {
  const [key, ...rest] = steps(at), old = root as Item;
  const inner = rest.length ? put(old[key], rest.join("."), value) : value;
  const copy: Item | unknown[] = Array.isArray(root) ? [...root] : { ...old };
  if (keys.has(root as object)) keys.set(copy, keyOf(root as object));
  if (inner === undefined && !Array.isArray(copy)) delete copy[key];
  else (copy as Item)[key] = inner;
  return copy as T;
}

/** Takes a field away, and with its last field the thing it belonged to. */
export function clear<T>(root: T, at: string): T {
  const next = put(root, at, undefined), up = steps(at).slice(0, -1).join("."), rest = up && get(next, up);
  return isItem(rest) && !Object.keys(rest).length && !/(^|\.)\d+$/.test(up) ? put(next, up, undefined) : next;
}

export const insert = <T,>(list: T[], i: number, item: T) => [...list.slice(0, i), item, ...list.slice(i)];
export const without = <T,>(list: T[], i: number) => list.filter((_, n) => n !== i);
export function move<T>(list: T[], from: number, to: number) {
  const item = list[from];
  return insert(without(list, from), to, item);
}

/** Whether two pieces of content say the same. The order of keys does not matter, and neither do empty extras. */
export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => same(v, b[i]));
  if (!isItem(a) || !isItem(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => same(a[k], b[k]));
}

/** What the live site has in the same place. Projects, skills and sections are found by who they are, not by their position. */
export function counterpart(live: unknown, draft: unknown, at: string): unknown {
  let there = live, here = draft;
  for (const key of steps(at)) {
    const next = here && typeof here === "object" ? (here as Item)[key] : undefined;
    if (Array.isArray(there) && isItem(next) && typeof next.id === "string") there = there.find((x) => isItem(x) && x.id === next.id);
    else there = there && typeof there === "object" ? (there as Item)[key] : undefined;
    here = next;
  }
  return there;
}

/** An address for something new, made from its name, that nothing else has. */
export function idFor(name: string, taken: string[]) {
  const plain = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\+/g, "p").replace(/#/g, "-sharp").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "") || "item";
  let id = plain;
  for (let n = 2; taken.includes(id); n++) id = `${plain}-${n}`;
  return id;
}
