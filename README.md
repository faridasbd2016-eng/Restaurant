# AMAZ Restaurant v2.7.1
Restaurant Management Software — POS, KOT, Reservations, Accounts, Staff & Salary, Kitchen Display, Tables, Inventory with recipe, Purchase, Customers, Expenses, Reports, Day Close.
**Powered by AMAZ ERP Solution**

## Files
| File | Purpose |
|---|---|
| `index.html` | The full software (single file). Host on GitHub Pages or open directly. |
| `local-server.js` | Local Server (LAN) — office PC sync + serves the software on Wi-Fi. |
| `google-apps-script.gs` | Google Drive based sync server. |
| `supabase.sql` | Supabase table for cloud sync. |

## Mobile / Tablet app (Android)
Open the software link (GitHub Pages or `http://SERVER-IP:8090`) in Chrome on the phone/tab → menu ⋮ → **Install app / Add to Home screen**. It opens full-screen like an Android app, with its own icon.
Waiter phone: login as Waiter → POS / Tables · Kitchen tab: login as Kitchen (screen stays on).

## QR ordering (customers order from their phone)
1. Sync must be **Local Server** or **Google Apps Script** (update `local-server.js` / `google-apps-script.gs` to this version and redeploy the script).
2. Settings → Online / QR Ordering → Order page link: your GitHub Pages link (Google) or `http://SERVER-IP:8090/` (Local Server).
3. Show / Print QR codes → put one on each table. Orders arrive in POS → 🌐 Online → Accept → kitchen.

## First login
Username: `admin` · Password: `admin123` → change it from **Users**.

## GitHub Pages
Upload all files to a repo → Settings → Pages → Branch `main` / root → open `https://<user>.github.io/<repo>/`.

## Sync options (Settings → Device & Sync)
Give every device a different **Device Code** (A, B, C…).
1. **Local Server (LAN)** — install Node.js on the server PC, put `local-server.js` + `index.html` in one folder, run `node local-server.js`. Use the URL shown (e.g. `http://192.168.0.10:8090`) and key `amaz1234` (change with env `AMAZ_KEY`). Waiter phones can open the same URL. Daily backup copies are kept in `amaz-data/backup`.
2. **Google Apps Script** — see the steps at the top of `google-apps-script.gs`.
3. **Supabase** — run `supabase.sql`, then use project URL + anon key.

## License
Keys are created with the **AMAZ License Generator (vendor only)** → Product: **AMAZ Restaurant**.
Same system as all AMAZ products: signed `AMAZ1-…` key, plan & amount, paid period, number of PCs, vendor payment details.
Without a key the software runs as a 30-day trial. After expiry there is a 7-day grace period.
Activate on the main computer in Chrome / Edge (Settings → License); other devices get it through sync.
