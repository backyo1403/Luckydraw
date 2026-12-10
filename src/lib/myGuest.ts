const KEY = "vna-gala-my-guest";
export const getMyGuest = () => {
  try { return localStorage.getItem(KEY); } catch { return null; }
};
export const setMyGuest = (id: string) => {
  try { localStorage.setItem(KEY, id); } catch {}
};
