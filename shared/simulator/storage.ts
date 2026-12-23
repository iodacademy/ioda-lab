export interface SimulatorStorage {
  prefix: string;
  get<T>(key: string, fallback: T): T;
  set<T>(key: string, value: T): boolean;
  remove(key: string): void;
  clearAll(): void;
}

/**
 * Helper localStorage terisolasi per simulator.
 * Contoh prefix: "legal-contract", "ldd", atau "oss-perizinan" (menjadi "<prefix>:").
 */
export function createSimulatorStorage(namespace: string): SimulatorStorage {
  const prefix = namespace.endsWith(":") ? namespace : `${namespace}:`;

  const makeKey = (key: string) => `${prefix}${key}`;

  return {
    prefix,
    get<T>(key: string, fallback: T): T {
      if (typeof window === "undefined") return fallback;
      try {
        const raw = window.localStorage.getItem(makeKey(key));
        if (raw === null) return fallback;
        return JSON.parse(raw) as T;
      } catch {
        return fallback;
      }
    },
    set<T>(key: string, value: T): boolean {
      if (typeof window === "undefined") return false;
      try {
        window.localStorage.setItem(makeKey(key), JSON.stringify(value));
        return true;
      } catch {
        return false;
      }
    },
    remove(key: string): void {
      if (typeof window === "undefined") return;
      try {
        window.localStorage.removeItem(makeKey(key));
      } catch {
        // abaikan jika storage diblokir browser
      }
    },
    clearAll(): void {
      if (typeof window === "undefined") return;
      try {
        const keysToRemove: string[] = [];
        for (let i = 0; i < window.localStorage.length; i += 1) {
          const current = window.localStorage.key(i);
          if (current && current.startsWith(prefix)) {
            keysToRemove.push(current);
          }
        }
        for (const k of keysToRemove) {
          window.localStorage.removeItem(k);
        }
      } catch {
        // abaikan jika storage diblokir browser
      }
    },
  };
}