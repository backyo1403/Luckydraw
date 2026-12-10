// URL helpers that work both on the deployed site (normal paths)
// and in the standalone test HTML (hash routing, e.g. lucky-draw-test.html#/admin).

type HashWindow = Window & { __HASH_ROUTER__?: boolean };

const isHash = () => typeof window !== "undefined" && Boolean((window as HashWindow).__HASH_ROUTER__);

/** Absolute URL of an app page, e.g. appUrl("/checkin") */
export function appUrl(path: string): string {
  if (typeof window === "undefined") return path;
  if (isHash()) return `${window.location.href.split("#")[0]}#${path}`;
  return `${window.location.origin}${path}`;
}

/** Link target for an app page (for <a href>) */
export function appHref(path: string): string {
  return isHash() ? `#${path}` : path;
}

/** Current app path, e.g. "/admin" */
export function currentPath(): string {
  if (typeof window === "undefined") return "/";
  if (isHash()) return (window.location.hash.slice(1) || "/").split("?")[0];
  return window.location.pathname;
}
