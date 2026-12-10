// The test HTML always runs in demo mode, so the Firebase SDK is left out of the bundle.
import type { Backend } from "@/lib/data/types";

export const firebaseConfig = {};
export const hasFirebaseConfig = false;
export function createFirebaseBackend(): Backend {
  throw new Error("Firebase is not available in the standalone test build");
}
