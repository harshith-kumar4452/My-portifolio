/** The numbers that anyone may see. Asked for once on a page, however many places show them. */
let asked: Promise<{ visitors: number; questions: number } | null> | null = null;
export const numbers = () => (asked ??= fetch("/api/numbers").then((r) => (r.status === 200 ? r.json() : null)).catch(() => null));
