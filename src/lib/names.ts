import { SEATS_PER_ROW, SEAT_LETTERS } from "./config";

export type Title = "Mr" | "Ms";

/** Remove Vietnamese diacritics: "Bùi Thanh Tú" -> "Bui Thanh Tu" */
export function stripDiacritics(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

/** Normalise spaces and capitalise each word */
export function cleanName(s: string): string {
  return s
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((w) => (w ? w.charAt(0).toLocaleUpperCase("vi") + w.slice(1).toLocaleLowerCase("vi") : w))
    .join(" ");
}

export function cleanText(s: string): string {
  return s.trim().replace(/\s+/g, " ");
}

/** Airline-style name: "Bùi Thanh Tú", Mr -> "BUI/THANH TU MR" */
export function passName(fullName: string, title: Title): string {
  const parts = stripDiacritics(fullName).toUpperCase().trim().split(/\s+/);
  if (parts.length === 1) return `${parts[0]} ${title.toUpperCase()}`;
  const [last, ...rest] = parts;
  return `${last}/${rest.join(" ")} ${title.toUpperCase()}`;
}

/** Short label above a 3D passenger: "Mr. Thanh Tú" */
export function shortName(fullName: string, title: Title): string {
  const parts = fullName.trim().split(/\s+/);
  const given = parts.length >= 3 ? parts.slice(-2).join(" ") : parts[parts.length - 1];
  return `${title}. ${given}`;
}

export function displayName(fullName: string, title: Title): string {
  return `${title}. ${fullName}`;
}

/** Seat from check-in sequence: 1 -> 1A, 6 -> 1F, 7 -> 2A */
export function seatFromSeq(seq: number): { row: number; col: number; label: string } {
  const idx = Math.max(0, seq - 1);
  const row = Math.floor(idx / SEATS_PER_ROW) + 1;
  const col = idx % SEATS_PER_ROW;
  return { row, col, label: `${row}${SEAT_LETTERS[col]}` };
}

/** A seat label such as "12C" -> row 12, col 2 */
export function parseSeat(label: string): { row: number; col: number; label: string } {
  const m = /^(\d{1,2})([A-F])$/.exec(label);
  if (!m) return { row: 1, col: 0, label: "1A" };
  return { row: Number(m[1]), col: SEAT_LETTERS.indexOf(m[2]), label };
}

/** Seat of a guest: the random seat given at check-in (older records: from the sequence number) */
export function seatOf(g: { seat?: string; seqNo: number }) {
  return g.seat ? parseSeat(g.seat) : seatFromSeq(g.seqNo);
}

/** The cabin has at least this many rows; it grows if more guests arrive */
export const SEAT_ROWS_MIN = 15;

/**
 * A random free seat. Seats are spread over the whole cabin (at least 15 rows = 90 seats),
 * which grows so it is never more than ~80% full.
 */
export function pickRandomSeat(taken: string[]): string {
  const used = new Set(taken);
  const rows = Math.max(SEAT_ROWS_MIN, Math.ceil((taken.length + 1) / (SEATS_PER_ROW * 0.8)));
  const free: string[] = [];
  for (let r = 1; r <= rows; r++) for (let c = 0; c < SEATS_PER_ROW; c++) if (!used.has(`${r}${SEAT_LETTERS[c]}`)) free.push(`${r}${SEAT_LETTERS[c]}`);
  return free[secureRandomInt(free.length)];
}

export function pad3(n: number): string {
  return String(n).padStart(3, "0");
}

/** De-duplication key: same name + company => same guest */
export async function guestKey(fullName: string, company: string): Promise<string> {
  const norm = `${stripDiacritics(fullName).toLowerCase().replace(/\s+/g, " ").trim()}|${stripDiacritics(company)
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()}`;
  const data = new TextEncoder().encode(norm);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 24);
}

/** Cryptographically secure, unpredictable random integer */
export function secureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 0) throw new Error("empty");
  const arr = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  let x: number;
  do {
    crypto.getRandomValues(arr);
    x = arr[0];
  } while (x >= limit);
  return x % maxExclusive;
}
