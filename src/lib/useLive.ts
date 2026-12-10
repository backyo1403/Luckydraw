"use client";

import { useEffect, useState } from "react";
import { getBackend, IDLE_CONTROL, type Control, type Draw, type Guest, type PrizeState } from "./data";

export function useLive(enabled: boolean) {
  const [guests, setGuests] = useState<Guest[]>([]);
  const [prizes, setPrizes] = useState<PrizeState[]>([]);
  const [draws, setDraws] = useState<Draw[]>([]);
  const [control, setControl] = useState<Control>(IDLE_CONTROL);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const b = getBackend();
    b.ensureSetup().catch((e) => console.error("ensureSetup", e));
    const u1 = b.subscribeGuests((g) => {
      setGuests([...g].sort((a, b) => a.seqNo - b.seqNo));
      setLoaded(true);
    });
    const u2 = b.subscribePrizes(setPrizes);
    const u3 = b.subscribeDraws((d) => setDraws([...d].sort((a, b) => a.createdAt - b.createdAt)));
    const u4 = b.subscribeControl(setControl);
    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, [enabled]);

  return { guests, prizes, draws, control, loaded };
}
