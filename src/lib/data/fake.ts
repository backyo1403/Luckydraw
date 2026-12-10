import type { Title } from "../names";
import { randomAvatar, type Avatar } from "../avatar";

const LAST = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Vũ", "Đặng", "Bùi", "Đỗ", "Ngô", "Dupont", "Martin", "Bernard"];
const MID_M = ["Văn", "Đức", "Minh", "Quang", "Hữu", "Thanh"];
const MID_F = ["Thị", "Ngọc", "Thu", "Minh", "Thanh", "Phương"];
const GIVEN_M = ["Anh", "Hùng", "Tú", "Long", "Nam", "Dũng", "Khoa", "Phúc", "Huy", "Sơn", "Pierre", "Louis"];
const GIVEN_F = ["Lan", "Hương", "Linh", "Mai", "Trang", "Hà", "Ngân", "Thảo", "Vy", "Yến", "Camille", "Claire"];
const COMPANIES = [
  "Air France", "Vietnam Airlines", "Accor", "Bureau Veritas", "Vietcombank Paris", "Saigon Tourist",
  "Galeries Lafayette", "Thales", "Total Energies", "Embassy of Vietnam", "Club Med", "BNP Paribas",
];

function pick<T>(a: T[]): T {
  return a[Math.floor(Math.random() * a.length)];
}

export function fakeGuest(): { title: Title; fullName: string; company: string; avatar: Avatar } {
  const title: Title = Math.random() < 0.5 ? "Mr" : "Ms";
  const last = pick(LAST);
  const western = ["Dupont", "Martin", "Bernard"].includes(last);
  const given = title === "Mr" ? pick(GIVEN_M) : pick(GIVEN_F);
  const fullName = western ? `${last} ${given}` : `${last} ${title === "Mr" ? pick(MID_M) : pick(MID_F)} ${given}`;
  return { title, fullName, company: pick(COMPANIES), avatar: randomAvatar(title) };
}
