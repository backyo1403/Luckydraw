// =====================================================================
//  EVENT SETTINGS — edit the content here, no need to touch any other code
// =====================================================================

export const EVENT = {
  name: "Vietnam Airlines Year End Party 2026",
  carrier: "VIETNAM AIRLINES",
  flight: "VNA2027",
  from: "PARIS",
  to: "HAPPY NEW YEAR 2027",
  /** Shown on the pass in airline style */
  dateLabel: "11DEC",
  dateLong: "11/12/2026",
  gate: "YACHTS OF PARIS",
  travelClass: "Business Class",
  zone: "SKYPRIORITY",
};

export const GREETING = {
  title: "Welcome aboard flight VNA2027!",
  body:
    "Vietnam Airlines sincerely thanks you for being with us. We wish you a wonderful evening, good health and a happy, prosperous New Year!",
  registered: "You have been successfully registered. Stay tuned for a special surprise tonight!",
};

export type PrizeDef = {
  id: string;
  order: number;
  name: string; // shown to admins and on the big screen
  label: string; // printed on the 3D voucher
  sub: string;
};

/** The 5 prizes. Each draw picks one of the remaining prizes at random. */
/**
 * The prizes, in the order they are drawn (`order`). Each press of DRAW A PRIZE gives the next prize
 * in this order to a guest picked at random. The Business Class ticket is the last, grand prize.
 */
export const PRIZES: PrizeDef[] = [
  { id: "surprise1", order: 1, name: "Surprise gift #1", label: "SURPRISE GIFT", sub: "A GIFT FOR YOU" },
  { id: "economy", order: 2, name: "Economy Class ticket", label: "ECONOMY CLASS", sub: "ROUND-TRIP TICKET" },
  { id: "surprise2", order: 3, name: "Surprise gift #2", label: "SURPRISE GIFT", sub: "A GIFT FOR YOU" },
  { id: "upgrade1", order: 4, name: "Business Class upgrade voucher #1", label: "BUSINESS UPGRADE", sub: "VOUCHER" },
  { id: "surprise3", order: 5, name: "Surprise gift #3", label: "SURPRISE GIFT", sub: "A GIFT FOR YOU" },
  { id: "premium", order: 6, name: "Premium Economy Class ticket", label: "PREMIUM ECONOMY", sub: "ROUND-TRIP TICKET" },
  { id: "surprise4", order: 7, name: "Surprise gift #4", label: "SURPRISE GIFT", sub: "A GIFT FOR YOU" },
  { id: "surprise5", order: 8, name: "Surprise gift #5", label: "SURPRISE GIFT", sub: "A GIFT FOR YOU" },
  { id: "upgrade2", order: 9, name: "Business Class upgrade voucher #2", label: "BUSINESS UPGRADE", sub: "VOUCHER" },
  { id: "business", order: 10, name: "Business Class ticket", label: "BUSINESS CLASS", sub: "ROUND-TRIP TICKET" },
];

/** The next prize to draw: the first one (by order) that has no winner yet */
export function nextPrize(wonIds: Iterable<string>): PrizeDef | undefined {
  const won = new Set(wonIds);
  return [...PRIZES].sort((a, b) => a.order - b.order).find((p) => !won.has(p.id));
}

/** The grand prize is presented by a guest presenter instead of the flight attendant */
export const PRESENTER = { prizeId: "business", name: "Nguyen Tien Hoang" };

export const SEATS_PER_ROW = 6;
export const SEAT_LETTERS = ["A", "B", "C", "D", "E", "F"];
