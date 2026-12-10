// Builds lucky-draw-test.html: the whole app in ONE self-contained HTML file (demo mode).
// Usage: npm run build:test-html
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const shims = join(root, "standalone", "shims");
const out = root;
mkdirSync(out, { recursive: true });

// 1) JavaScript bundle
const result = await build({
  entryPoints: [join(root, "standalone", "main.tsx")],
  bundle: true,
  write: false,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  minify: true,
  jsx: "automatic",
  legalComments: "none",
  logLevel: "warning",
  logOverride: { "unsupported-directive": "silent" },
  tsconfig: join(root, "tsconfig.json"),
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [
    {
      name: "next-shims",
      setup(b) {
        b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: join(shims, "next-navigation.ts") }));
        b.onResolve({ filter: /^next\/link$/ }, () => ({ path: join(shims, "next-link.tsx") }));
        b.onResolve({ filter: /^next\/dynamic$/ }, () => ({ path: join(shims, "next-dynamic.tsx") }));
        b.onResolve({ filter: /\/data\/firebase$|^\.\/firebase$/ }, (a) =>
          a.importer.includes(join("lib", "data")) || a.path.includes("data/firebase") ? { path: join(shims, "firebase-stub.ts") } : undefined,
        );
      },
    },
  ],
});
let js = result.outputFiles[0].text;

// 2) Brand images -> data URIs
const brandDir = join(root, "public", "brand");
for (const f of readdirSync(brandDir)) {
  const uri = `data:image/png;base64,${readFileSync(join(brandDir, f)).toString("base64")}`;
  js = js.split(`/brand/${f}`).join(uri);
}

// 3) Tailwind CSS
const cssOut = join(root, ".tmp-test.css");
execFileSync(process.execPath, [join(root, "node_modules", "@tailwindcss", "cli", "dist", "index.mjs"), "-i", join(root, "src", "app", "globals.css"), "-o", cssOut, "--minify"], {
  cwd: root,
  stdio: "inherit",
});
const css = readFileSync(cssOut, "utf8");

// 4) Be Vietnam Pro font, embedded
const fontDir = join(root, "node_modules", "@fontsource", "be-vietnam-pro");
let fonts = "";
for (const w of [300, 400, 500, 600, 700]) {
  const src = readFileSync(join(fontDir, `${w}.css`), "utf8");
  fonts += src.replace(/url\(\.\/files\/([^)]+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync(join(fontDir, "files", f)).toString("base64")})`)
    .replace(/,\s*url\(\.\/files\/[^)]+\.woff\)\s*format\('woff'\)/g, "");
}

// 5) Single HTML file
const lotus = `data:image/png;base64,${readFileSync(join(brandDir, "lotus-gold.png")).toString("base64")}`;
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="theme-color" content="#064a5c" />
<title>Vietnam Airlines Year End Party · Lucky Draw (test build)</title>
<link rel="icon" href="${lotus}" />
<style>${fonts}</style>
<style>${css}</style>
</head>
<body>
<div id="root"></div>
<script>window.__HASH_ROUTER__ = true;</script>
<script>${js.replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>
`;
writeFileSync(join(out, "lucky-draw-test.html"), html);
try { (await import("node:fs")).rmSync(cssOut); } catch {}
console.log(`lucky-draw-test.html written (${(html.length / 1024 / 1024).toFixed(2)} MB)`);
