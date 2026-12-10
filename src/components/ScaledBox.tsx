"use client";

import { useEffect, useRef, useState } from "react";

/** Scales a fixed-size design block to fit the width of its container */
export function ScaledBox({ width, height, children }: { width: number; height: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(Math.min(1.15, el.clientWidth / width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);
  return (
    <div ref={ref} className="w-full" style={{ height: height * scale }}>
      <div style={{ width, height, transform: `scale(${scale})`, transformOrigin: "top left", marginLeft: `max(0px, calc((100% - ${width * scale}px) / 2))` }}>
        {children}
      </div>
    </div>
  );
}
