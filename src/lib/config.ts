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
export const PRIZES: PrizeDef[] = [
  { id: "business", order: 1, name: "Business Class ticket", label: "BUSINESS CLASS", sub: "ROUND-TRIP TICKET" },
  { id: "premium", order: 2, name: "Premium Economy Class ticket", label: "PREMIUM ECONOMY", sub: "ROUND-TRIP TICKET" },
  { id: "economy", order: 3, name: "Economy Class ticket", label: "ECONOMY CLASS", sub: "ROUND-TRIP TICKET" },
  { id: "upgrade1", order: 4, name: "Business Class upgrade voucher #1", label: "BUSINESS UPGRADE", sub: "VOUCHER" },
  { id: "upgrade2", order: 5, name: "Business Class upgrade voucher #2", label: "BUSINESS UPGRADE", sub: "VOUCHER" },
];

export const SEATS_PER_ROW = 6;
export const SEAT_LETTERS = ["A", "B", "C", "D", "E", "F"];
