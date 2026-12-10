import type { Title } from "../names";
import type { Avatar } from "../avatar";

export type GuestStatus = "active" | "removed";

export type Guest = {
  id: string;
  title: Title;
  fullName: string;
  company: string;
  seqNo: number;
  /** seat label given at random at check-in, e.g. "12C" */
  seat: string;
  status: GuestStatus;
  prizeId: string | null;
  /** Won but not present => excluded from further draws */
  noShow: boolean;
  createdAt: number;
  /** 3D figure chosen at check-in */
  avatar: Avatar;
};

export type PrizeState = {
  id: string;
  winnerGuestId: string | null;
  drawId: string | null;
  awardedAt: number | null;
};

export type DrawStatus = "pending" | "revealed" | "cancelled";

export type Draw = {
  id: string;
  prizeId: string;
  guestId: string;
  status: DrawStatus;
  createdAt: number;
  revealedAt: number | null;
};

export type ScreenState = "idle" | "drawing" | "revealed";
/** What the big screen shows while no draw is running */
export type ScreenView = "plane" | "cabin" | "pilot";

export type Control = {
  state: ScreenState;
  drawId: string | null;
  prizeId: string | null;
  guestId: string | null;
  updatedAt: number;
  view?: ScreenView;
};

export type CheckInInput = { title: Title; fullName: string; company: string; avatar?: Avatar };

export type AuthUser = { email: string; uid: string; isAdmin: boolean } | null;

export type Unsub = () => void;

export interface Backend {
  mode: "firebase" | "demo";
  checkIn(input: CheckInInput): Promise<{ id: string; existed: boolean }>;
  getGuest(id: string): Promise<Guest | null>;

  onAuth(cb: (u: AuthUser) => void): Unsub;
  login(email: string, password: string): Promise<void>;
  logout(): Promise<void>;

  subscribeGuests(cb: (g: Guest[]) => void): Unsub;
  subscribePrizes(cb: (p: PrizeState[]) => void): Unsub;
  subscribeDraws(cb: (d: Draw[]) => void): Unsub;
  subscribeControl(cb: (c: Control) => void): Unsub;

  ensureSetup(): Promise<void>;
  setGuestStatus(id: string, status: GuestStatus): Promise<void>;
  /** Draw: pick one remaining prize and one eligible guest at random. The result is only revealed on the big screen. */
  startDraw(): Promise<void>;
  markRevealed(drawId: string): Promise<void>;
  backToIdle(): Promise<void>;
  /** switch the camera of the big screen (plane / cabin / pilot) */
  setView(view: ScreenView): Promise<void>;
  cancelDraw(drawId: string): Promise<void>;
  resetDraws(): Promise<void>;
  seedFakeGuests(n: number): Promise<void>;
  deleteAllGuests(): Promise<void>;
}

export const IDLE_CONTROL: Control = { state: "idle", drawId: null, prizeId: null, guestId: null, updatedAt: 0 };

export function isEligible(g: Guest): boolean {
  return g.status === "active" && !g.prizeId && !g.noShow;
}
