/** What a visitor can write, in characters from and to. The forms on the page and the server agree on it. */
export const QUESTION = [3, 500] as const, NAME = [2, 100] as const, MESSAGE = [10, 5000] as const;
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, EMAIL_MOST = 200;
export const fits = (text: string, [least, most]: readonly [number, number]) => text.length >= least && text.length <= most;
export const reachable = (email: string) => EMAIL.test(email) && email.length <= EMAIL_MOST;
