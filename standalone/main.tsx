// Entry point of the standalone test HTML (demo mode, hash routing, no server needed).
import { createRoot } from "react-dom/client";
import { useRoute } from "./shims/next-navigation";
import CheckinPage from "@/app/checkin/page";
import PassPage from "@/app/pass/[id]/page";
import QrPage from "@/app/qr/page";
import LoginPage from "@/app/admin/login/page";
import AdminPage from "@/app/admin/page";
import ScreenPage from "@/app/screen/page";
import { EVENT } from "@/lib/config";
import { DEMO_PASSWORD } from "@/lib/data/demo";

function resetDemo() {
  if (!confirm("Clear all demo data (guests, draws, sign-in) stored in this browser?")) return;
  ["vna-gala-demo-db", "vna-gala-demo-auth", "vna-gala-my-guest"].forEach((k) => localStorage.removeItem(k));
  location.hash = "#/test";
  location.reload();
}

function Card({ href, title, desc, step }: { href: string; title: string; desc: string; step: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="block rounded-2xl bg-white p-5 shadow-sm hover:shadow-md transition text-[#10333d]">
      <div className="text-xs font-semibold tracking-widest text-[#9c7a2c]">{step}</div>
      <div className="mt-1 text-lg font-semibold text-[#064a5c]">{title} ↗</div>
      <div className="mt-1 text-sm text-slate-500">{desc}</div>
    </a>
  );
}

function TestHub() {
  return (
    <main className="min-h-dvh bg-vna text-white">
      <div className="mx-auto max-w-4xl px-6 py-10">
        <img src="/brand/logo-white-full.png" alt="Vietnam Airlines" className="h-10 w-auto" />
        <h1 className="mt-8 text-3xl font-semibold">Lucky Draw · test build</h1>
        <p className="mt-2 text-white/75 max-w-2xl">
          This single HTML file runs the whole app in <b>demo mode</b>: no server and no Firebase. Data is stored in this
          browser only, and every tab you open from here shares it. Each link opens in a new tab so you can keep the admin
          page and the presentation screen side by side.
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <Card step="STEP 1" href="#/admin" title="Admin" desc={`Sign in with any email and the password "${DEMO_PASSWORD}". Open "Test tools" to create 70 sample guests.`} />
          <Card step="STEP 2" href="#/screen" title="Presentation screen" desc="The 3D scene for the big screen. Press Full screen and Turn on sound." />
          <Card step="STEP 3" href="#/checkin?new=1" title="Guest check-in" desc="What guests see after scanning the QR code. Try it at phone size (F12 › device toolbar)." />
          <Card step="EXTRA" href="#/qr" title="QR code page" desc="The printable QR code. In this test file it points to the local file, so it only works on this computer." />
        </div>
        <div className="mt-8 rounded-2xl bg-white/10 border border-white/15 p-5 text-sm leading-relaxed">
          <div className="font-semibold text-[#ecd08a]">How to run a draw</div>
          <ol className="mt-2 list-decimal pl-5 space-y-1 text-white/85">
            <li>Open Admin, sign in, and create sample guests (or check in a few guests yourself).</li>
            <li>Open the Presentation screen in another tab or window. It uses the same sign-in.</li>
            <li>In Admin, press <b>DRAW A PRIZE</b> and watch the screen tab.</li>
            <li>When the winner has been revealed, press <b>Continue</b> in Admin to go back to the flying plane.</li>
          </ol>
          <p className="mt-3 text-white/60">
            Event: {EVENT.flight} · {EVENT.from} → {EVENT.to} · {EVENT.dateLong} · {EVENT.gate}
          </p>
        </div>
        <button onClick={resetDemo} className="mt-6 rounded-xl border border-white/30 px-4 py-2 text-sm hover:bg-white/10">
          Reset demo data
        </button>
      </div>
    </main>
  );
}

function TestMenuButton() {
  return (
    <a
      href="#/test"
      title="Back to the test menu"
      className="fixed left-0 top-1/2 z-[5000] -translate-y-1/2 rounded-r-lg bg-black/30 px-[3px] py-2.5 text-[8px] font-semibold tracking-wider text-white/80 [writing-mode:vertical-rl] hover:bg-black/70"
    >
      TEST MENU
    </a>
  );
}

function App() {
  const { path } = useRoute();
  let page: React.ReactNode;
  if (path === "/" || path === "/test") page = <TestHub />;
  else if (path === "/checkin") page = <CheckinPage />;
  else if (path.startsWith("/pass/")) page = <PassPage />;
  else if (path === "/qr") page = <QrPage />;
  else if (path === "/admin/login") page = <LoginPage />;
  else if (path === "/admin") page = <AdminPage />;
  else if (path === "/screen") page = <ScreenPage />;
  else page = <TestHub />;
  return (
    <>
      {page}
      {path !== "/" && path !== "/test" && <TestMenuButton />}
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
