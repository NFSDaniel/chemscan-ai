import { vi } from "vitest";

// Minimal in-memory Storage implementation (fallback if jsdom's is unavailable).
const createMemoryStorage = (): Storage => {
  let store: Record<string, string> = {};
  return {
    get length() {
      return Object.keys(store).length;
    },
    clear() {
      store = {};
    },
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
    },
    key(index: number) {
      return Object.keys(store)[index] ?? null;
    },
    removeItem(key: string) {
      delete store[key];
    },
    setItem(key: string, value: string) {
      store[String(key)] = String(value);
    },
  };
};

const jsdomStorage =
  typeof window !== "undefined" && window.localStorage ? window.localStorage : null;
const storage: Storage = jsdomStorage ?? createMemoryStorage();

// Node 22+/26 ships an experimental `localStorage` global that is `undefined`
// unless `--localstorage-file` is provided. That global shadows jsdom's
// implementation inside Vitest, so we force a working storage for all tests.
vi.stubGlobal("localStorage", storage);
try {
  Object.defineProperty(globalThis, "localStorage", {
    value: storage,
    configurable: true,
    writable: true,
  });
} catch {
  /* best effort */
}
if (typeof window !== "undefined") {
  try {
    Object.defineProperty(window, "localStorage", {
      value: storage,
      configurable: true,
    });
  } catch {
    /* best effort */
  }
}

