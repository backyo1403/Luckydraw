"use client";

import { createDemoBackend } from "./demo";
import { createFirebaseBackend, hasFirebaseConfig } from "./firebase";
import type { Backend } from "./types";

export * from "./types";

let instance: Backend | null = null;

/** Returns the Firebase backend when configured, otherwise demo mode. Browser only. */
export function getBackend(): Backend {
  if (!instance) instance = hasFirebaseConfig ? createFirebaseBackend() : createDemoBackend();
  return instance;
}
