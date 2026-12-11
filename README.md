# Vietnam Airlines Year End Party 2026: Check-in & 3D Lucky Draw

Web app for the party on 11/12/2026 at Yachts of Paris.

| Page | Used by | What it does |
|---|---|---|
| `/` or `/checkin` | Guests | Scan the QR code, enter Mr/Ms, name and company, then build a 3D avatar |
| `/pass/[id]` | Guests | Personal boarding pass, welcome message, "Save boarding pass" button |
| `/qr` | Event team | QR code to print or project |
| `/admin` | Admins | Live guest list, remove/restore guests, lucky draw, CSV export |
| `/screen` | Big screen | 3D scene: the plane flying in the sky, and the draw inside the cabin |

Built with Next.js 16, React 19, Tailwind CSS 4, Three.js (React Three Fiber) and Firebase (Firestore + Authentication). It deploys to Vercel.

---

## Live setup (done)

| What | Where |
|---|---|
| GitHub | https://github.com/backyo1403/Luckydraw (branch `main`; every push redeploys on Vercel) |
| Vercel | project `luckydraw` → https://luckydraw-alpha-olive.vercel.app |
| Firebase | project **Luckydraw** (`luckydraw-d5c7e`): Authentication (Email/Password), Cloud Firestore in `europe-west9` (Paris), rules from `firestore.rules` |
| Admin | `admin@vietnamairlines.com` (listed in Firestore `admins/{uid}`) |

- https://luckydraw-alpha-olive.vercel.app opens a start page with four choices: Guest check-in, Admin, Presentation screen, QR code. The QR code leads straight to `/checkin`.
- The Firebase web config is in `src/lib/firebase.config.ts` (public identifiers; security comes from the rules). `NEXT_PUBLIC_FIREBASE_*` env vars override it if set.
- To change the rules later: edit `firestore.rules`, then `firebase deploy --only firestore:rules` (or paste into Firebase Console › Firestore › Rules › Publish).
- To add another admin: create the user in Authentication › Users, then add a document `admins/<that user's UID>` in Firestore.

## 0. Quick test: `lucky-draw-test.html`

Double-click **`lucky-draw-test.html`** to open it in Chrome or Edge. No install and no internet connection are needed.

- The whole app is packed into this one file and runs in **demo mode**. Data stays in that browser only.
- The start page links to every view. Each link opens in a new tab.
- Admin sign-in: any email, password `demo1234`.
- Guests create their avatar in step 2 of check-in: hair style and colour (natural colours plus special ones: pink, blue, purple, mint, platinum, orange, and two multi-colour ombrés), skin tone, outfit (suit, blazer, dress, áo dài, shirt) and colour, shoes (formal shoes, high heels, chunky sneakers) and their colour, a hat (nón lá, fedora, cap, beret, Santa hat, party hat), a beard or moustache (stubble, moustache, handlebar, goatee, full beard; same colour as the hair) and a facial expression (happy, laughing, panicked, crying, wink, in love, cool, sleepy, star-struck…). That avatar is the guest's figure in the cabin.
- Characters are chibi-style 3D figures (big head, glossy toy-like eyes). Each one has a small skeleton, so it can sit, stand up, walk and wave; clothes (jacket, shirt and tie, trousers, skirt, áo dài, pilot uniform, shoes) are separate pieces worn over the body.
- To try a draw:
  1. In Admin, open **Test tools & reset** and press **Create 70 sample guests**.
  2. Open **Presentation screen** in another tab.
  3. In Admin, press **DRAW A PRIZE**.
- **Reset demo data** on the start page clears everything.

To rebuild this file after changing the code, run `npm run build:test-html`.

## 1. Run locally

Requires Node.js 22 or later.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

Without Firebase settings the app runs in demo mode, exactly like the test HTML.

## 2. Set up Firebase

1. Go to https://console.firebase.google.com and create a new project.
2. **Build › Firestore Database › Create database**. Choose *Production mode* and a `europe-west` location (close to Paris).
3. **Build › Authentication › Get started**. Enable **Email/Password**.
4. Create the admin account: **Authentication › Users › Add user**. Then copy the new user's **User UID**.
5. Grant admin rights: **Firestore › Start collection**.
   - Collection ID: `admins`
   - Document ID: paste the **User UID**
   - Add any field, for example `email` = the admin's email
   - Repeat steps 4–5 for each extra admin.
6. Security rules: **Firestore › Rules**. Paste the contents of `firestore.rules` and press **Publish**.
   You can also run `npx firebase-tools deploy --only firestore:rules`.
7. Web config: **Project settings › General › Your apps › Add app › Web (</>)**. Copy the 6 values of `firebaseConfig`.

## 3. Push to GitHub

```bash
git init
git add .
git commit -m "VNA Year End Party app"
git branch -M main
git remote add origin https://github.com/<account>/<repo>.git
git push -u origin main
```

## 4. Deploy on Vercel

1. Go to https://vercel.com/new and **Import** the GitHub repo.
2. Under **Environment Variables**, add these 6 variables, using the values from step 2.7:

```
NEXT_PUBLIC_FIREBASE_API_KEY
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
NEXT_PUBLIC_FIREBASE_PROJECT_ID
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
NEXT_PUBLIC_FIREBASE_APP_ID
```

3. Press **Deploy**. If you change a variable later, **Redeploy** so it takes effect.
4. In Firebase, add the Vercel domain (for example `your-app.vercel.app`) under **Authentication › Settings › Authorized domains**.

To run locally against the real Firebase project, copy `.env.example` to `.env.local` and fill in the values.

## 5. Rehearse before the event (strongly recommended)

1. Open `/admin` and sign in.
2. Open **Test tools & reset** › **Create 70 sample guests (TEST)**.
3. On the projector laptop, open `/screen` (no sign-in needed), then press **Full screen** and **Turn on sound**.
4. In `/admin`, press **DRAW A PRIZE**, watch the screen, then press **Continue**. Also try **Cancel & redraw**.
5. **Important:** when you are done, press **↺ Reset all guests & prizes** (in Admin › More, or the left column on a computer) **twice**. This deletes all guests and awarded prizes and resets the sequence numbers to 001 and frees all seats.
6. Open `/qr` and print the QR code, or show it on a screen.

## 6. How the draw works on the night

- **Idle screen:** a Vietnam Airlines plane flies through a sunset sky with fireworks. The corner shows the number of guests on board and a QR code for late arrivals.
- **DRAW A PRIZE:** each press gives the **next prize in a fixed order** to an eligible guest picked at random. The 10 prizes, in order: Surprise gift #1, Economy Class ticket, Surprise gift #2, Business Class upgrade voucher #1, Surprise gift #3, Premium Economy Class ticket, Surprise gift #4, Surprise gift #5, Business Class upgrade voucher #2, Business Class ticket. Change the order or the prizes in `src/lib/config.ts` (`PRIZES`, field `order`). The admin's prize list shows them in this order and marks the NEXT one.
  - Random numbers come from `crypto.getRandomValues`.
  - The result is written in a transaction, so the same guest or prize can never be picked twice.
  - Not even the admin sees the result before the big screen reveals it.
- **On the big screen:**
  1. The camera flies into a cabin window.
  2. Inside (a Boeing 787-style cabin, 3+3 seats, at least 15 rows, bulkheads with a doorway, logo and screens at both ends, window shades at different heights and sunlight coming in on one side), the camera tours the aisle for about 10 seconds. Every guest sits in the seat printed on their pass, as their own avatar, with a name label.
  3. The flight attendant in an áo dài steps out of the galley through the bulkhead doorway and shows the voucher (Vietnam Airlines logo + prize name).
  4. She walks up and down the aisle at random for about 30 seconds, arms relaxed, carrying the voucher at her side. At some stops she turns to a guest, holds the voucher out and waggles it as if to hand it over, then pulls it back and walks on. At the winner's row she first teases the guest across the aisle (the twist), then turns to the real winner. While she walks, the cabin turns into a bar: the lights dim, coloured lights pulse in each zone, moving beams sweep the aisle, and every passenger (the winner too) waves, claps, cheers or raises a hand to be picked. The lights come back up for the hand-over.
  - The grand prize (Business Class ticket) is presented by **Nguyen Tien Hoang** instead of the flight attendant: a character in a navy suit, light blue shirt and navy polka-dot tie, with his name above his head. Set in `PRESENTER` (`src/lib/config.ts`) and `PRESENTER_SPEC` (`src/components/screen/Cabin.tsx`).
  5. She stops at the winner's row (window, middle or aisle seat) and shows the voucher; the camera zooms in on the winner.
  6. The winner stands up, walks out into the aisle and stands next to the flight attendant. She hands over the voucher, they hold it together facing the camera, and the winner cheers: spotlight, confetti, fanfare and the congratulations card.
- **Continue:** the admin presses it to return to the idle screen before the next prize.
- **Big screen camera** (top of the Draw tab in Admin) switches what the screen shows while no draw is running:
  - **✈️ Plane:** the A350 flying through the sunset (default);
  - **💺 Cabin:** a slow tour of the cabin with every checked-in guest in their seat and the flight attendant strolling the aisle;
  - **👨‍✈️ Pilot:** a close-up from outside the cockpit, with the captain waving through the windscreen.
- **Winner not present:** use **Cancel & redraw (not present)**. The prize goes back into the draw and that guest is excluded.
- **Before the draw:** press **Remove** on any guest who should not take part. Removed guests are not drawn and do not appear in the cabin. Use **Restore** to undo.
- **If the big screen freezes:** in Admin, press **Reveal the result here**. Reloading `/screen` shows the current result again.

## 7. Changing the content

All event text lives in `src/lib/config.ts`: flight number, from/to, date, gate, welcome message and the names of the 5 prizes. Logos live in `public/brand/`.

## 8. Technical notes

- Seats are given at random at check-in, anywhere in the cabin (at least 15 rows × 6 = 90 seats; the cabin grows so it is never more than about 80% full). The sequence number (Seq No.) still follows check-in order. Taken seats are recorded with the check-in counter (`meta/counter.taken`), so two guests can never get the same seat.
- Duplicate protection:
  - The same name + company reopens the existing pass.
  - A phone that has already checked in reopens its pass automatically. Use "Check in another guest" to register someone else on the same phone.
- Only `/admin` needs a sign-in (email + password). `/screen`, `/qr` and `/checkin` are open. The guest list, prizes and draw state are therefore readable without signing in (the screen shows them anyway); only admins can change them, apart from the screen marking a result as revealed.
- Check-in, boarding pass and admin are designed for iPhone first:
  - layouts fit iPhone SE up to Pro Max, and respect the notch and home indicator;
  - on iPhone, "Save to Photos" opens the iOS share sheet; if that is not available, the pass opens as an image to press and hold;
  - the admin page has bottom tabs (Draw · Guests · More) and iOS-style confirmation sheets. On a computer it switches to a two-column layout;
  - add the site to the Home Screen (Share › Add to Home Screen) to open admin full screen like an app.
- On the projector laptop, use Chrome on a machine with a decent GPU, keep it plugged in and turn off sleep mode.
- The presentation screen has a **Quality** button (top right, appears when you move the mouse). **High** adds soft shadows, ambient occlusion and glow. If the animation stutters on the event laptop, switch to **Fast**. The choice is remembered.

```
src/
  app/                  pages (checkin, pass, qr, admin, screen)
  components/
    BoardingPass.tsx    portrait pass (phones) and landscape pass (desktop and PNG export)
    screen/             3D scene: Plane, SkyScene, Cabin, Attendant, director (choreography), sound
  lib/
    config.ts           event content
    data/               Firebase backend and demo mode
    urls.ts             URL helpers (normal routing / hash routing)
standalone/             build script for lucky-draw-test.html
firestore.rules         Firestore security rules
lucky-draw-test.html    self-contained test build (demo mode)
```
