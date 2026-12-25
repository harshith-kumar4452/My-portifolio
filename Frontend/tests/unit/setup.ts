import { vi } from "vitest";

/** Unit tests run outside a web request, so there is no preview and nobody is signed in. */
vi.mock("next/headers", () => ({
  draftMode: async () => ({ isEnabled: false }),
  cookies: async () => ({ getAll: () => [], set: () => {} }),
  headers: async () => new Headers(),
}));
/** The page cache belongs to the running site. Here everything is read afresh. */
vi.mock("next/cache", () => ({ unstable_cache: (read: unknown) => read, updateTag: vi.fn() }));
