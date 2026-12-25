/**
 * Uploaded files are written into the content as /files/<name>, so that the content does not depend on where they are
 * kept. What a visitor's browser is given is the real address: the public copy, or a short-lived one in the preview.
 */
const FILE = /^\/files\/([a-z0-9][a-z0-9-]*\.[a-z0-9.]+)$/;

/** The name of an uploaded file, or null for anything else. */
export const fileName = (address: string) => FILE.exec(address)?.[1] ?? null;
export const fileAddress = (name: string) => `/files/${name}`;

/** The same content with every uploaded file's address replaced. */
export function withFiles<T>(value: T, address: (name: string) => string): T {
  if (typeof value === "string") {
    const name = fileName(value);
    return (name ? address(name) : value) as T;
  }
  if (Array.isArray(value)) return value.map((v) => withFiles(v, address)) as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, withFiles(v, address)])) as T;
  return value;
}

/** The names of the uploaded files a piece of content uses, each once. */
export function filesIn(value: unknown) {
  const names = new Set<string>();
  withFiles(value, (name) => { names.add(name); return name; });
  return [...names];
}
