import { PUBLIC_FIREBASE_CONFIG } from "../firebase.config";
import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
} from "firebase/auth";
import {
  initializeFirestore,
  getFirestore,
  doc,
  getDoc,
  getDocs,
  collection,
  onSnapshot,
  runTransaction,
  writeBatch,
  updateDoc,
  setDoc,
  type Firestore,
} from "firebase/firestore";
import { nextPrize, PRIZES } from "../config";
import { cleanName, cleanText, guestKey, pickRandomSeat, seatFromSeq, secureRandomInt } from "../names";
import { fakeGuest } from "./fake";
import { sanitizeAvatar } from "../avatar";
import {
  IDLE_CONTROL,
  isEligible,
  type AuthUser,
  type Backend,
  type CheckInInput,
  type Control,
  type Draw,
  type Guest,
  type PrizeState,
} from "./types";

const C = PUBLIC_FIREBASE_CONFIG;
export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || C.apiKey,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || C.authDomain,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || C.projectId,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || C.storageBucket,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || C.messagingSenderId,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || C.appId,
};

export const hasFirebaseConfig = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

export function createFirebaseBackend(): Backend {
  let app: FirebaseApp;
  let db: Firestore;
  if (getApps().length) {
    app = getApps()[0];
    db = getFirestore(app);
  } else {
    app = initializeApp(firebaseConfig);
    db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
  }
  const auth: Auth = getAuth(app);

  const guestsCol = collection(db, "guests");
  const prizesCol = collection(db, "prizes");
  const drawsCol = collection(db, "draws");
  const controlRef = doc(db, "control", "screen");
  const counterRef = doc(db, "meta", "counter");

  const toGuest = (id: string, d: Record<string, unknown>): Guest => ({
    id,
    title: (d.title as Guest["title"]) ?? "Mr",
    fullName: String(d.fullName ?? ""),
    company: String(d.company ?? ""),
    seqNo: Number(d.seqNo ?? 0),
    seat: typeof d.seat === "string" ? d.seat : seatFromSeq(Number(d.seqNo ?? 0)).label,
    status: (d.status as Guest["status"]) ?? "active",
    prizeId: (d.prizeId as string | null) ?? null,
    noShow: Boolean(d.noShow),
    createdAt: Number(d.createdAt ?? 0),
    avatar: sanitizeAvatar(d.avatar, (d.title as Guest["title"]) ?? "Mr", id),
  });

  async function createGuestsTx(inputs: { id: string; data: CheckInInput }[]) {
    return runTransaction(db, async (tx) => {
      const existing = await Promise.all(inputs.map((i) => tx.get(doc(guestsCol, i.id))));
      const counter = await tx.get(counterRef);
      let n = counter.exists() ? Number(counter.data().value ?? 0) : 0;
      const taken: string[] = counter.exists() && Array.isArray(counter.data().taken) ? [...counter.data().taken] : [];
      const created: string[] = [];
      inputs.forEach((inp, idx) => {
        if (existing[idx].exists()) return;
        n += 1;
        const seat = pickRandomSeat(taken);
        taken.push(seat);
        tx.set(doc(guestsCol, inp.id), {
          title: inp.data.title,
          fullName: inp.data.fullName,
          company: inp.data.company,
          seqNo: n,
          seat,
          status: "active",
          prizeId: null,
          noShow: false,
          createdAt: Date.now(),
          avatar: sanitizeAvatar(inp.data.avatar, inp.data.title, inp.id),
        });
        created.push(inp.id);
      });
      if (created.length) tx.set(counterRef, { value: n, taken });
      return created;
    });
  }

  const backend: Backend = {
    mode: "firebase",

    async checkIn(input) {
      const data: CheckInInput = {
        title: input.title,
        fullName: cleanName(input.fullName),
        company: cleanText(input.company),
        avatar: input.avatar,
      };
      const id = await guestKey(data.fullName, data.company);
      const created = await createGuestsTx([{ id, data }]);
      return { id, existed: created.length === 0 };
    },

    async getGuest(id) {
      const snap = await getDoc(doc(guestsCol, id));
      return snap.exists() ? toGuest(snap.id, snap.data()) : null;
    },

    onAuth(cb) {
      return onAuthStateChanged(auth, async (u) => {
        if (!u) return cb(null);
        let isAdmin = false;
        try {
          const a = await getDoc(doc(db, "admins", u.uid));
          isAdmin = a.exists();
        } catch {
          isAdmin = false;
        }
        cb({ email: u.email ?? "", uid: u.uid, isAdmin } as AuthUser);
      });
    },
    async login(email, password) {
      await signInWithEmailAndPassword(auth, email, password);
    },
    async logout() {
      await signOut(auth);
    },

    subscribeGuests(cb) {
      return onSnapshot(guestsCol, (s) => cb(s.docs.map((d) => toGuest(d.id, d.data()))));
    },
    subscribePrizes(cb) {
      return onSnapshot(prizesCol, (s) =>
        cb(
          s.docs.map((d) => ({
            id: d.id,
            winnerGuestId: d.data().winnerGuestId ?? null,
            drawId: d.data().drawId ?? null,
            awardedAt: d.data().awardedAt ?? null,
          })) as PrizeState[],
        ),
      );
    },
    subscribeDraws(cb) {
      return onSnapshot(drawsCol, (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Draw)));
    },
    subscribeControl(cb) {
      return onSnapshot(controlRef, (s) => cb(s.exists() ? ({ ...IDLE_CONTROL, ...s.data() } as Control) : IDLE_CONTROL));
    },

    async ensureSetup() {
      const snap = await getDocs(prizesCol);
      const have = new Set(snap.docs.map((d) => d.id));
      const batch = writeBatch(db);
      let dirty = false;
      for (const p of PRIZES) {
        if (!have.has(p.id)) {
          batch.set(doc(prizesCol, p.id), { winnerGuestId: null, drawId: null, awardedAt: null });
          dirty = true;
        }
      }
      const c = await getDoc(controlRef);
      if (!c.exists()) {
        batch.set(controlRef, { ...IDLE_CONTROL, updatedAt: Date.now() });
        dirty = true;
      }
      if (dirty) await batch.commit();
    },

    async setGuestStatus(id, status) {
      await updateDoc(doc(guestsCol, id), { status });
    },

    async startDraw() {
      for (let attempt = 0; attempt < 4; attempt++) {
        const [gs, ps] = await Promise.all([getDocs(guestsCol), getDocs(prizesCol)]);
        const eligible = gs.docs.map((d) => toGuest(d.id, d.data())).filter(isEligible);
        const next = nextPrize(ps.docs.filter((d) => d.data().winnerGuestId).map((d) => d.id));
        if (!next) throw new Error("All prizes have been awarded.");
        if (!eligible.length) throw new Error("No eligible guests left to draw.");
        const guest = eligible[secureRandomInt(eligible.length)];
        const prizeId = next.id; // prizes go in a fixed order; the winner is random
        const drawRef = doc(drawsCol);
        try {
          await runTransaction(db, async (tx) => {
            const c = await tx.get(controlRef);
            const g = await tx.get(doc(guestsCol, guest.id));
            const p = await tx.get(doc(prizesCol, prizeId));
            if (c.exists() && c.data().state !== "idle") throw new Error("BUSY");
            if (!g.exists() || !isEligible(toGuest(g.id, g.data()))) throw new Error("RETRY");
            if (p.exists() && p.data().winnerGuestId) throw new Error("RETRY");
            const now = Date.now();
            tx.set(drawRef, { prizeId, guestId: guest.id, status: "pending", createdAt: now, revealedAt: null });
            tx.update(doc(guestsCol, guest.id), { prizeId });
            tx.set(doc(prizesCol, prizeId), { winnerGuestId: guest.id, drawId: drawRef.id, awardedAt: now }, { merge: true });
            tx.set(controlRef, { state: "drawing", drawId: drawRef.id, prizeId, guestId: guest.id, updatedAt: now }, { merge: true });
          });
          return;
        } catch (e) {
          const msg = (e as Error).message;
          if (msg === "BUSY") throw new Error("A draw is still in progress.");
          if (msg !== "RETRY") throw e;
        }
      }
      throw new Error("Could not draw right now, please try again.");
    },

    async markRevealed(drawId) {
      await runTransaction(db, async (tx) => {
        const c = await tx.get(controlRef);
        const d = await tx.get(doc(drawsCol, drawId));
        if (d.exists() && d.data().status === "pending") {
          tx.update(doc(drawsCol, drawId), { status: "revealed", revealedAt: Date.now() });
        }
        if (c.exists() && c.data().drawId === drawId && c.data().state === "drawing") {
          tx.update(controlRef, { state: "revealed", updatedAt: Date.now() });
        }
      });
    },

    async backToIdle() {
      await setDoc(controlRef, { ...IDLE_CONTROL, updatedAt: Date.now() }, { merge: true });
    },

    async setView(view) {
      await setDoc(controlRef, { view, updatedAt: Date.now() }, { merge: true });
    },

    async cancelDraw(drawId) {
      await runTransaction(db, async (tx) => {
        const d = await tx.get(doc(drawsCol, drawId));
        if (!d.exists() || d.data().status === "cancelled") return;
        const { guestId, prizeId } = d.data() as Draw;
        const c = await tx.get(controlRef);
        tx.update(doc(drawsCol, drawId), { status: "cancelled" });
        tx.update(doc(guestsCol, guestId), { prizeId: null, noShow: true });
        tx.update(doc(prizesCol, prizeId), { winnerGuestId: null, drawId: null, awardedAt: null });
        if (c.exists() && c.data().drawId === drawId) tx.set(controlRef, { ...IDLE_CONTROL, updatedAt: Date.now() }, { merge: true });
      });
    },

    async resetDraws() {
      const [gs, ds] = await Promise.all([getDocs(guestsCol), getDocs(drawsCol)]);
      const batch = writeBatch(db);
      gs.docs.forEach((d) => {
        if (d.data().prizeId || d.data().noShow) batch.update(d.ref, { prizeId: null, noShow: false });
      });
      ds.docs.forEach((d) => batch.delete(d.ref));
      PRIZES.forEach((p) => batch.set(doc(prizesCol, p.id), { winnerGuestId: null, drawId: null, awardedAt: null }));
      batch.set(controlRef, { ...IDLE_CONTROL, updatedAt: Date.now() }, { merge: true });
      await batch.commit();
    },

    async seedFakeGuests(n) {
      const inputs = await Promise.all(
        Array.from({ length: n }, async () => {
          const data = fakeGuest();
          data.company = `${data.company} (TEST)`;
          return { id: await guestKey(data.fullName + Math.random(), data.company), data };
        }),
      );
      for (let i = 0; i < inputs.length; i += 100) await createGuestsTx(inputs.slice(i, i + 100));
    },

    async deleteAllGuests() {
      await backend.resetDraws();
      const gs = await getDocs(guestsCol);
      for (let i = 0; i < gs.docs.length; i += 400) {
        const batch = writeBatch(db);
        gs.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
      await setDoc(counterRef, { value: 0, taken: [] });
    },
  };
  return backend;
}
