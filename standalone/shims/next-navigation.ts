// Minimal hash-based replacement for next/navigation, used only by the standalone test HTML.
import { useEffect, useReducer } from "react";

type Route = { path: string; query: URLSearchParams; hash: string };
const listeners = new Set<() => void>();
let cache: Route | null = null;

export function readRoute(): Route {
  const hash = window.location.hash;
  if (cache && cache.hash === hash) return cache;
  const raw = hash.slice(1) || "/";
  const [path, q = ""] = raw.split("?");
  cache = { path: path || "/", query: new URLSearchParams(q), hash };
  return cache;
}

const notify = () => listeners.forEach((l) => l());
window.addEventListener("hashchange", notify);

export function useRoute(): Route {
  const [, force] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    listeners.add(force);
    return () => {
      listeners.delete(force);
    };
  }, []);
  return readRoute();
}

const router = {
  push(url: string) {
    window.location.hash = url;
  },
  replace(url: string) {
    history.replaceState(null, "", `#${url}`);
    notify();
  },
  back() {
    history.back();
  },
  refresh() {},
  prefetch() {},
};

export function useRouter() {
  return router;
}

export function useSearchParams() {
  return useRoute().query;
}

export function useParams<T extends Record<string, string>>(): T {
  const { path } = useRoute();
  const m = path.match(/^\/pass\/([^/]+)/);
  return (m ? { id: decodeURIComponent(m[1]) } : {}) as unknown as T;
}

export function usePathname() {
  return useRoute().path;
}
