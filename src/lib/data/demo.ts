// DEMO MODE: used when Firebase is not configured.
// Data lives in the browser's localStorage and syncs between tabs
// (open /admin and /screen in the same browser to try the draw).

import { nextPrize, PRIZES } from "../config";
import { cleanName, cleanText, guestKey, pickRandomSeat, seatFromSeq, secureRandomInt } from "../names";
import { fakeGuest } from "./fake";
import { sanitizeAvatar } from "../avatar";
import {
  IDLE_CONTROL,
  isEligible,
  type AuthUser,
  type Backend,
  type Control,
  type Draw,
  type Guest,
  type PrizeState,
} from "./types";

type DB = {
  guests: Record<string, Guest>;
  prizes: Record<string, PrizeState>;
  draws: Record<string, Draw>;
  control: Control;
  counter: number;
};

const KEY = "vna-gala-demo-db";
const AUTH_KEY = "vna-gala-demo-auth";
export const DEMO_PASSWORD = "demo1234";

function emptyDb(): DB {
  const prizes: Record<string, PrizeState> = {};
  PRIZES.forEach((p) => (prizes[p.id] = { id: p.id, winnerGuestId: null, drawId: null, awardedAt: null }));
  return { guests: {}, prizes, draws: {}, control: { ...IDLE_CONTROL }, counter: 0 };
}

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const db: DB = { ...emptyDb(), ...JSON.parse(raw) };
      // prizes added to the config later
      PRIZES.forEach((p) => (db.prizes[p.id] ??= { id: p.id, winnerGuestId: null, drawId: null, awardedAt: null }));
      for (const id of Object.keys(db.prizes)) if (!PRIZES.some((p) => p.id === id)) delete db.prizes[id];
      return db;
    }
  } catch {}
  return emptyDb();
}

const listeners = new Set<() => void>();
let channel: BroadcastChannel | null = null;

function save(db: DB) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {}
  listeners.forEach((l) => l());
  channel?.postMessage("changed");
}

function subscribe<T>(select: (db: DB) => T, cb: (v: T) => void) {
  const run = () => cb(select(load()));
  listeners.add(run);
  const onStorage = (e: StorageEvent) => e.key === KEY && run();
  window.addEventListener("storage", onStorage);
  setTimeout(run, 0);
  return () => {
    listeners.delete(run);
    window.removeEventListener("storage", onStorage);
  };
}

function uid() {
  return Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
}

export function createDemoBackend(): Backend {
  if (typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel(KEY);
    channel.onmessage = () => listeners.forEach((l) => l());
  }
  const authListeners = new Set<(u: AuthUser) => void>();
  const currentUser = (): AuthUser => {
    try {
      const e = localStorage.getItem(AUTH_KEY);
      return e ? { email: e, uid: "demo", isAdmin: true } : null;
    } catch {
      return null;
    }
  };

  const addGuest = (db: DB, id: string, data: { title: Guest["title"]; fullName: string; company: string; avatar?: unknown }) => {
    db.counter += 1;
    const seat = pickRandomSeat(Object.values(db.guests).map((g) => g.seat ?? seatFromSeq(g.seqNo).label));
    db.guests[id] = {
      id,
      ...data,
      avatar: sanitizeAvatar(data.avatar, data.title, id),
      seqNo: db.counter,
      seat,
      status: "active",
      prizeId: null,
      noShow: false,
      createdAt: Date.now(),
    };
  };

  const backend: Backend = {
    mode: "demo",
    async checkIn(input) {
      const data = { title: input.title, fullName: cleanName(input.fullName), company: cleanText(input.company), avatar: input.avatar };
      const id = await guestKey(data.fullName, data.company);
      const db = load();
      if (db.guests[id]) return { id, existed: true };
      addGuest(db, id, data);
      save(db);
      return { id, existed: false };
    },
    async getGuest(id) {
      const g = load().guests[id];
      return g ? { ...g, avatar: sanitizeAvatar(g.avatar, g.title, g.id) } : null;
    },
    onAuth(cb) {
      authListeners.add(cb);
      setTimeout(() => cb(currentUser()), 0);
      return () => authListeners.delete(cb);
    },
    async login(email, password) {
      if (password !== DEMO_PASSWORD) throw new Error(`Demo mode: the password is "${DEMO_PASSWORD}"`);
      localStorage.setItem(AUTH_KEY, email || "admin@demo");
      authListeners.forEach((l) => l(currentUser()));
    },
    async logout() {
      localStorage.removeItem(AUTH_KEY);
      authListeners.forEach((l) => l(null));
    },
    subscribeGuests: (cb) => subscribe((db) => Object.values(db.guests).map((g) => ({ ...g, avatar: sanitizeAvatar(g.avatar, g.title, g.id) })), cb),
    subscribePrizes: (cb) => subscribe((db) => Object.values(db.prizes), cb),
    subscribeDraws: (cb) => subscribe((db) => Object.values(db.draws), cb),
    subscribeControl: (cb) => subscribe((db) => db.control, cb),
    async ensureSetup() {
      const db = load();
      if (!localStorage.getItem(KEY)) save(db);
    },
    async setGuestStatus(id, status) {
      const db = load();
      if (db.guests[id]) db.guests[id].status = status;
      save(db);
    },
    async startDraw() {
      const db = load();
      if (db.control.state !== "idle") throw new Error("A draw is still in progress.");
      const eligible = Object.values(db.guests).filter(isEligible);
      const next = nextPrize(Object.values(db.prizes).filter((p) => p.winnerGuestId).map((p) => p.id));
      if (!next) throw new Error("All prizes have been awarded.");
      if (!eligible.length) throw new Error("No eligible guests left to draw.");
      const g = eligible[secureRandomInt(eligible.length)];
      const p = db.prizes[next.id]; // prizes go in a fixed order; the winner is random
      const id = uid();
      const now = Date.now();
      db.draws[id] = { id, prizeId: p.id, guestId: g.id, status: "pending", createdAt: now, revealedAt: null };
      db.guests[g.id].prizeId = p.id;
      db.prizes[p.id] = { ...p, winnerGuestId: g.id, drawId: id, awardedAt: now };
      db.control = { ...db.control, state: "drawing", drawId: id, prizeId: p.id, guestId: g.id, updatedAt: now };
      save(db);
    },
    async markRevealed(drawId) {
      const db = load();
      const d = db.draws[drawId];
      if (d && d.status === "pending") {
        d.status = "revealed";
        d.revealedAt = Date.now();
      }
      if (db.control.drawId === drawId && db.control.state === "drawing") db.control.state = "revealed";
      save(db);
    },
    async backToIdle() {
      const db = load();
      db.control = { ...db.control, ...IDLE_CONTROL, updatedAt: Date.now() };
      save(db);
    },
    async setView(view) {
      const db = load();
      db.control = { ...db.control, view, updatedAt: Date.now() };
      save(db);
    },
    async cancelDraw(drawId) {
      const db = load();
      const d = db.draws[drawId];
      if (!d || d.status === "cancelled") return;
      d.status = "cancelled";
      if (db.guests[d.guestId]) {
        db.guests[d.guestId].prizeId = null;
        db.guests[d.guestId].noShow = true;
      }
      db.prizes[d.prizeId] = { id: d.prizeId, winnerGuestId: null, drawId: null, awardedAt: null };
      if (db.control.drawId === drawId) db.control = { ...db.control, ...IDLE_CONTROL, updatedAt: Date.now() };
      save(db);
    },
    async resetDraws() {
      const db = load();
      Object.values(db.guests).forEach((g) => {
        g.prizeId = null;
        g.noShow = false;
      });
      const fresh = emptyDb();
      db.prizes = fresh.prizes;
      db.draws = {};
      db.control = { ...db.control, ...IDLE_CONTROL, updatedAt: Date.now() };
      save(db);
    },
    async seedFakeGuests(n) {
      const db = load();
      for (let i = 0; i < n; i++) {
        const data = fakeGuest();
        data.company = `${data.company} (TEST)`;
        addGuest(db, uid(), data);
      }
      save(db);
    },
    async deleteAllGuests() {
      save(emptyDb());
    },
  };
  return backend;
}
