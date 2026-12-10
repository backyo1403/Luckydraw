import * as THREE from "three";

// Brand palette
export const C = {
  teal: "#0b7c96",
  tealDark: "#075a6e",
  jade: "#3cb7a9",
  gold: "#d1a43a",
  goldLight: "#ecd08a",
  cream: "#f3ecd9",
  seat: "#1f6f78",
};

const cache = new Map<string, THREE.Texture>();

function canvasTex(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, opts?: { repeat?: [number, number] }) {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (opts?.repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...opts.repeat);
  }
  cache.set(key, t);
  return t;
}

/** Fuselage livery (LatheGeometry UVs: u = around the body, v = along it, v=1 at the nose) */
export function liveryTexture() {
  return canvasTex("livery", 2048, 1024, (g, W, H) => {
    // u -> x, v -> y (inverted because the texture is flipped)
    g.fillStyle = C.teal;
    g.fillRect(0, 0, W, H);
    // cream belly around u=0.25 (underside)
    const belly0 = 0.25 - 0.2,
      belly1 = 0.25 + 0.2;
    g.fillStyle = "#f6f1e4";
    g.fillRect(belly0 * W, 0, (belly1 - belly0) * W, H);
    // gold cheatlines
    g.fillStyle = C.gold;
    g.fillRect(belly0 * W - 10, 0, 12, H);
    g.fillRect(belly1 * W - 2, 0, 12, H);
    // subtle highlight along the crown
    const grd = g.createLinearGradient(0.6 * W, 0, 0.9 * W, 0);
    grd.addColorStop(0, "rgba(255,255,255,0)");
    grd.addColorStop(0.5, "rgba(255,255,255,0.08)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0.6 * W, 0, 0.3 * W, H);
    // windows: both sides, slightly above the centre line
    g.fillStyle = "#123540";
    const winU = [1 - 0.05, 0.5 + 0.05];
    for (const u of winU) {
      for (let v = 0.16; v < 0.86; v += 0.0105) {
        if (Math.abs(v - 0.3) < 0.012 || Math.abs(v - 0.55) < 0.012 || Math.abs(v - 0.8) < 0.012) continue;
        const x = u * W,
          y = (1 - v) * H;
        g.beginPath();
        g.ellipse(x, y, 7, 4.5, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    // doors
    g.strokeStyle = "rgba(255,255,255,0.55)";
    g.lineWidth = 2;
    for (const u of winU) {
      for (const v of [0.3, 0.55, 0.8, 0.13]) {
        const x = u * W,
          y = (1 - v) * H;
        g.strokeRect(x - 26, y - 10, 52, 20);
      }
    }
    // cockpit windows
    g.fillStyle = "#0b1e25";
    for (const u of [0.955, 0.545, 0.75]) {
      const x = u * W,
        y = (1 - 0.955) * H;
      g.beginPath();
      g.moveTo(x - 46, y + 6);
      g.lineTo(x + 46, y + 6);
      g.lineTo(x + 36, y - 8);
      g.lineTo(x - 36, y - 8);
      g.closePath();
      g.fill();
    }
  });
}

export function cloudTexture() {
  return canvasTex("cloud", 256, 256, (g, W, H) => {
    for (let i = 0; i < 14; i++) {
      const x = W * (0.25 + Math.random() * 0.5),
        y = H * (0.35 + Math.random() * 0.3),
        r = W * (0.12 + Math.random() * 0.16);
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, "rgba(255,255,255,0.55)");
      grd.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grd;
      g.fillRect(0, 0, W, H);
    }
  });
}

export function glowTexture() {
  return canvasTex("glow", 64, 64, (g, W, H) => {
    const grd = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(0.25, "rgba(255,255,255,.6)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
  });
}

/** Patterned blue seat fabric, as in the Boeing 787 cabin reference photo */
export function seatFabricTexture() {
  return canvasTex(
    "fabric",
    256,
    256,
    (g, W, H) => {
      const grd = g.createLinearGradient(0, 0, W, H);
      grd.addColorStop(0, "#1a93bd");
      grd.addColorStop(1, "#1585ad");
      g.fillStyle = grd;
      g.fillRect(0, 0, W, H);
      // woven noise
      for (let i = 0; i < 6000; i++) {
        g.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,30,60,0.09)";
        g.fillRect(Math.random() * W, Math.random() * H, 1.5, 1.5);
      }
      // leaf / lotus motif
      g.strokeStyle = "rgba(170,225,245,0.22)";
      g.lineWidth = 2;
      for (let y = 0; y < H; y += 32)
        for (let x = (y / 32) % 2 ? 16 : 0; x < W + 16; x += 32) {
          g.beginPath();
          g.moveTo(x, y + 4);
          g.quadraticCurveTo(x + 10, y + 14, x, y + 26);
          g.quadraticCurveTo(x - 10, y + 14, x, y + 4);
          g.stroke();
        }
    },
    { repeat: [1.5, 1.5] },
  );
}

export function carpetTexture() {
  return canvasTex(
    "carpet",
    256,
    256,
    (g, W, H) => {
      g.fillStyle = "#34464f";
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 4000; i++) {
        g.fillStyle = `rgba(${Math.random() < 0.5 ? "255,255,255" : "0,0,0"},${Math.random() * 0.08})`;
        g.fillRect(Math.random() * W, Math.random() * H, 2, 2);
      }
      g.fillStyle = "rgba(120,170,190,0.12)";
      for (let y = 0; y < H; y += 32)
        for (let x = (y / 32) % 2 ? 16 : 0; x < W; x += 32) {
          g.beginPath();
          g.arc(x + 8, y + 8, 3, 0, Math.PI * 2);
          g.fill();
        }
    },
    { repeat: [2, 12] },
  );
}

/** Prize voucher carried by the flight attendant: high-contrast, with the Vietnam Airlines logo */
export function voucherTexture(label: string, sub: string) {
  const key = `voucher-${label}-${sub}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const W = 1024,
    H = 600;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  const draw = (logo?: HTMLImageElement) => {
    g.clearRect(0, 0, W, H);
    // dark teal card with a thick gold frame
    g.beginPath();
    g.roundRect(0, 0, W, H, 44);
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#08586d");
    bg.addColorStop(1, "#03323e");
    g.fillStyle = bg;
    g.fill();
    const gold = g.createLinearGradient(0, 0, W, H);
    gold.addColorStop(0, "#f6dc8e");
    gold.addColorStop(0.5, "#d4a640");
    gold.addColorStop(1, "#f1d27a");
    g.lineWidth = 22;
    g.strokeStyle = gold;
    g.beginPath();
    g.roundRect(11, 11, W - 22, H - 22, 36);
    g.stroke();
    g.lineWidth = 3;
    g.strokeStyle = "rgba(246,220,142,.6)";
    g.beginPath();
    g.roundRect(40, 40, W - 80, H - 80, 24);
    g.stroke();
    // logo
    if (logo) {
      const lw = 520,
        lh = (lw * logo.height) / logo.width;
      g.drawImage(logo, (W - lw) / 2, 70, lw, lh);
    } else {
      g.fillStyle = "#fff";
      g.font = "700 56px 'Be Vietnam Pro', Arial, sans-serif";
      g.textAlign = "center";
      g.fillText("Vietnam Airlines", W / 2, 130);
    }
    g.textAlign = "center";
    g.fillStyle = "#f6dc8e";
    g.font = "600 34px 'Be Vietnam Pro', Arial, sans-serif";
    g.fillText("L U C K Y   D R A W   ·   2 0 2 7", W / 2, 210);
    // prize: big white bold text with a dark outline for contrast
    g.lineJoin = "round";
    g.strokeStyle = "rgba(0,0,0,.55)";
    g.lineWidth = 10;
    g.fillStyle = "#ffffff";
    fitText(g, label, W / 2, 340, W - 120, 116, 800, true);
    g.font = "700 50px 'Be Vietnam Pro', Arial, sans-serif";
    g.fillStyle = gold;
    g.fillText(sub, W / 2, 425);
    g.fillStyle = "rgba(255,255,255,.85)";
    g.font = "500 32px 'Be Vietnam Pro', Arial, sans-serif";
    g.fillText("Happy New Year 2027", W / 2, 510);
    t.needsUpdate = true;
  };
  draw();
  const img = new Image();
  img.onload = () => draw(img);
  img.src = "/brand/wordmark-mono-white.png";
  cache.set(key, t);
  return t;
}

/** Bright, borderless window glass (sky at dusk) */
export function windowTexture() {
  // blue sky above, a sea of clouds below (the view from cruising altitude)
  return canvasTex("window2", 128, 256, (g, W, H) => {
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, "#5f9fe0");
    grd.addColorStop(0.45, "#a9d0f5");
    grd.addColorStop(0.62, "#e8f2fb");
    grd.addColorStop(1, "#fff2df");
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    g.fillStyle = "rgba(255,255,255,.9)";
    for (let i = 0; i < 18; i++) {
      const x = (i * 47) % W,
        y = H * 0.68 + ((i * 29) % 70),
        r = 14 + ((i * 13) % 18);
      g.beginPath();
      g.ellipse(x, y, r * 1.6, r * 0.7, 0, 0, Math.PI * 2);
      g.fill();
    }
  });
}

function fitText(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, weight: number, outline = false) {
  let s = size;
  g.font = `${weight} ${s}px 'Be Vietnam Pro', Arial, sans-serif`;
  while (g.measureText(text).width > maxW && s > 30) {
    s -= 4;
    g.font = `${weight} ${s}px 'Be Vietnam Pro', Arial, sans-serif`;
  }
  if (outline) g.strokeText(text, x, y);
  g.fillText(text, x, y);
}

export function imageTexture(url: string) {
  const hit = cache.get(url);
  if (hit) return hit;
  const t = new THREE.TextureLoader().load(url);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  cache.set(url, t);
  return t;
}

/** Vietnamese flag: red field with a yellow five-pointed star (3:2) */
export function flagTexture() {
  return canvasTex("flag-vn", 300, 200, (g, w, h) => {
    g.fillStyle = "#da251d";
    g.fillRect(0, 0, w, h);
    const cx = w / 2,
      cy = h / 2,
      R = h * 0.3,
      r = R * 0.382;
    g.fillStyle = "#ffcd00";
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r : R;
      g.lineTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a));
    }
    g.closePath();
    g.fill();
  });
}

/** In-flight screen on the bulkhead: flight info for the party */
export function bulkheadScreenTexture() {
  return canvasTex("bulkhead-screen", 512, 300, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#0b3a4b");
    bg.addColorStop(1, "#06222d");
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    // map-like arc Paris -> 2027
    g.strokeStyle = "rgba(255,255,255,.12)";
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.moveTo(0, 40 + i * 30);
      g.bezierCurveTo(w * 0.3, 20 + i * 30, w * 0.7, 60 + i * 30, w, 40 + i * 30);
      g.stroke();
    }
    g.strokeStyle = "#e9c46a";
    g.lineWidth = 4;
    g.setLineDash([10, 8]);
    g.beginPath();
    g.moveTo(70, 210);
    g.quadraticCurveTo(w / 2, 40, w - 70, 190);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = "#e9c46a";
    for (const [x, y] of [[70, 210], [w - 70, 190]]) {
      g.beginPath();
      g.arc(x, y, 8, 0, Math.PI * 2);
      g.fill();
    }
    g.save();
    g.translate(w / 2 - 6, 118);
    g.rotate(0.12);
    g.fillStyle = "#ffffff";
    g.font = "bold 34px Arial";
    g.fillText("✈", -14, 12);
    g.restore();
    g.fillStyle = "#ffffff";
    g.font = "bold 30px Arial";
    g.textAlign = "left";
    g.fillText("PARIS", 34, 262);
    g.textAlign = "right";
    g.fillText("HAPPY NEW YEAR 2027", w - 24, 262);
    g.textAlign = "center";
    g.font = "600 22px Arial";
    g.fillStyle = "#9fd3df";
    g.fillText("VNA2027  ·  YACHTS OF PARIS", w / 2, 36);
  });
}

/** Soft vertical gradient used for sun beams (bright at the window, fading inwards) */
export function beamTexture() {
  return canvasTex("beam", 4, 128, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(0.5, "rgba(255,255,255,.45)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
  });
}
