/** The numbers that anyone may see. "visitors" is missing if the owner keeps that number private. */
export type Numbers = { questions: number; visitors?: number };

/** Asked for once on a page, however many places show them. */
let asked: Promise<Numbers | null> | null = null;
export const numbers = () => (asked ??= fetch("/api/numbers").then((r) => (r.status === 200 ? r.json() : null)).catch(() => null));
