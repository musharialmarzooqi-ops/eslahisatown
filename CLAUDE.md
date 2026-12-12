# سجل العمل الطلابي — جمعية الإصلاح، فرع مدينة عيسى

## How to talk to the user
- The user is مشاري المرزوقي. **Always reply in Arabic (Gulf dialect).**
- If he only asks for suggestions or ideas: consult first, don't build straight away.
- Leave the «الواحات» section alone. It has its own separate site for memorization records.
- The site is detached from Claude. No user-facing text may mention Claude or Claude accounts.
- Never use or ask for any secret key (`sk_...`).

## What the project is
A single-page web app (one HTML file with all the CSS and JS) that manages student activities: activities, students, parents, staff, finance, reviews, settings and backups, plus an activity poster designer.
- Live site: https://eslahisatown.netlify.app (Netlify, built from GitHub `main` via `netlify.toml`). Also still on https://eslahisatown.mushari-almarzooqi.workers.dev (Cloudflare Workers static assets, worker name `eslahisatown`).
- Data: Firebase project `eslah-isa-town` (Firestore + Auth).
- Admins: mushari.almarzooqi@gmail.com, ahmed.k.alqattan@gmail.com (in `config.json`).

## Files
- `src/app.html`: **the source; edit here**. It has no `<html>/<head>`. It contains `const FB_CONFIG=null;` and `const FB_ADMINS=[];` as placeholders. Don't touch them by hand.
- `config.json`: Firebase settings and the admin list (injected at build time).
- `build.py`: builds `dist/index.html` (adds the head, injects config). Run `python3 build.py`. It stamps a version (`<meta name="app-ver">` + `dist/version.json`); the page checks it every 3 min and when it becomes visible, reloads itself once per new version, or shows `.updbar` «حدّث الحين» if a modal is open or there are unsaved changes.
- `wrangler.jsonc`: Cloudflare settings. The repo (github.com/musharialmarzooqi-ops/eslahisatown) is connected to Cloudflare Workers Builds: every push to `main` runs `python3 build.py` then `npx wrangler deploy`. Manual deploy (`npm run deploy`) is only a fallback.
- `firestore.rules`: Firestore rules (published by hand in the Firebase console).
- `tests/`: Playwright scripts used earlier for testing (poster, editor, UI). They inject state `S` in local mode.

## Code architecture (src/app.html)
- New modules go before the final `\nboot();` line. New CSS goes before `'\n</style>\n\n<div id="intro"'`.
- To extend a view, wrap it: `const _v=vX; vX=function(){...}; VIEWS.x=vX`.
- `Act`: the action map (`data-a="name"`). `NEED`/`can()` handle permissions. `put/del` handle saving. `S` is state, `UI` is the UI state.
- Roles: `ME().role` is head / lead / supervisor / worker. `tdCan()` = head or lead.
- Terms: `TERMS` = term1, term2, spring, summer. Custom dates live in `settings.main.termDates[y][term]={f,t}`. Helpers: `guessTerm`, `ayOf`, `termRange`, `tdHit`.
- Unified year: `UI.yr` (with getters for `UI.actY`, `UI.st.y`, `UI.fin.y`, `UI.rw.y`); `yrBar()`, `yrBox()`, `Act.yrGo`.
- Firebase mode runs when `!inClaude() && FB_CONFIG`:
  - compat SDK 10.12.2.
  - `fbCol` with `fbEnc`/`fbDec` for nested arrays.
  - Admins sign in with Google. Staff sign in with phone + PIN, which becomes an email/password (`fbCreds`).
  - `access/{uid}` docs are provisioned by an admin (`fbProvAll`).
- Backups: `doBackup` (JSON + Excel). Restore: `rstPick`/`rstGo`.
- Poster: `drawPoster(a,o)`.
  - Layouts: classic/type/arch/ticket/split/circle.
  - Palettes and backgrounds: `bgm`. Decorations: `psDeco`.
  - Layers via `L(key,fn)` + `psCompose`. Per-element settings: `o.el[key]={dx,dy,s,r,op,col,hide}`.
  - Free items in `o.items`. Vector art in `psArt`/`PS_ARTS`. Templates in `PS_TPLS`.
  - Live preview `#psCv` with drag and pinch.
  - Pro layouts (v101, `psProDraw`, wraps `drawPoster`): six only — `mega`, `duo`, `fade`, `band`, `tilt`, `camp` (`PS_PRO`; `psRole` → bg for duo/fade/band). `PS_LAYOUTS`/`PS_TPLS` were spliced to these six; old layouts still render for saved posters but `openPoster` coerces to `mega`. Options `kash` (tatweel), `duo`, `art` (per activity via `catArt`, reset when activity changes), `pz`/`px`/`py` (image zoom/position sliders), `inart` (band: art inside title). Text fields `stage`, `price` (camp: big corner block; other layouts: `priceTag()` sticker top-left), `phone` (default from settings `psPhone`, shown bottom-left with phone icon). Image library = `S.pimg` entries with key `lib_*`. `renderPoster` wrapper hides old/advanced fields (simplified panel `.psprofld`). Fonts: Baloo Bhaijaan 2, Alexandria. Footer handles: `insta`, `insta2`.
  - v102: one current image (`psCurImg`: `bg` or `medImg`) used as background or centre via `imgAs` ('bg'|'mid', default from `psRole`); `pz/px/py` move the image, `az/ax/ay` move the drawing; `art:'none'` = no drawing (the drawings grid collapses to «＋ اختر رسمة», flag `PS_ARTOPEN`); drawings render as stickers via `psArtFx` (white outline + light). Drawings get 3D shading via `psShadeCtx` (flat hex fills → gradient + gloss). Add-ons (`extras()`, all layouts incl. camp): price (`pon` show/hide, `pst` big|sticker|pill|tag|card, `ppos` tl|tr|bl|br) and stage (`son`, default on only in camp; `sst` icon|pill|outline|ribbon; `spos`); inline inputs `data-pxt` write to `PS.tx`; per-element colour (`el[key].col`, `psTint`): text-only layers get a flat tint, filled layers get a hue recolour that keeps text and shading (text flips dark/white on light/dark targets); logos excluded; items shrink/shift to avoid logos; `EXB` = bottom limit per layout. Transparency box «💧 الشفافية»: `cz` (colour over the background photo, 0–150%, 100 = layout default; applied by `tintAdj(y0,h,fadeEnd)` in all six pro layouts — redraws the photo at alpha 1−CZ or adds dark colour above 100) and `fz` (bottom bar alpha multiplier via `footBar`). Per-element opacity is `el[key].op`.
- AI features were removed from the student site at the user's request. Don't bring them back there unless he asks. (The finance site's AI was kept at his request, via Netlify AI Gateway — see below.)

## Working rules
- After any change: `python3 build.py`, then test with Playwright if possible (mobile and iPad sizes; the user works on an iPad).
- Interface text is Arabic and the layout is RTL.
- Follow-up of absent students (home panel «طلاب يحتاجون متابعة»): collection `follow` (doc id = student id) `{claim:{uid,by,at}|null, log:[{uid,by,at,res,note}]}`. `fuState` → need / prog (claim < 6h, `FU_HOLD`) / done (log entry after last absence, res ≠ noans). Opening WhatsApp (`fuWa`) auto-claims and warns if someone else holds it; `fuRes` logs ok/come/excuse/noans. `fuMe()` = staff name or admin's Google name.
- Student profile (`stuProfile(id)`, opened by `Act.editStu`; editing moved to `spEdit` → `openForm('students')`): attendance rate + counts per period (`UI.spPer` 30/term/all), last sessions dots, 6-month bars, history, guardian WhatsApp/call, follow-up log, teacher notes stored in `follow/{id}.tnotes`.
- Staff notices (`ntOpen`, button in العاملون toolbar and on home for `manageStaff`): templates (activity reminder, prep, attendance, meeting, free) with `{الاسم}`; step 2 = per-staff wa.me links with a big «next» button; optional in-site notice in collection `notices` `{text,to:[staffIds],by,at,readBy:{sid:at}}` shown as a banner on home and «صفحتي» until «قريت» (`ntBanner`). WhatsApp stays as a fallback for staff without push.
- Web Push (phone notifications): `netlify/functions/push.mjs` at `/api/push` (Netlify only; on workers.dev the feature hides itself). VAPID keys are auto-generated and kept in Netlify Blobs (store `push`, key `vapid`) — no secrets anywhere. `GET ?op=key` → public key; `POST {op:'send',token,pid,msgs}` reads subscriptions from Firestore REST (`pushsubs/{who}` `{json,updatedAt}`, who = staff sid or `admin_`+uid) with the caller's ID token, encrypts RFC 8291 aes128gcm, returns `{sent,gone}`. Client: `pushCheck/pushSubscribe/pushSend/pushCard` (enable card on home/«صفحتي», iOS needs Add to Home Screen 16.4+ → `pushIosHelp`), «جرّب» in «صفحتي». `ntOpen` has «🔔 إشعار على جوالاتهم» (`NT.push`). `src/sw.js` shows notifications and opens the site on tap; `build.py` copies sw.js, manifest and icons to dist.
- Automatic reminders (only to the staff involved in the activity: supervisor + tasks + agenda + checklist owners; never escalated): `pnBuild()` computes a plan (activity day-before 19:00 with each worker's tasks/undone prep, 1h before start, «attendance not recorded» 20 min after end; calendar events with `staff` get day-before + 1h; monthly summary push on the 1st 09:00 to `@admins` + head). Times are Bahrain (+03:00). Any logged-in page uploads the plan (`op:'plan'`, every 20s if changed) to Netlify Blobs; `netlify/functions/push-cron.mjs` (every 10 min) sends due items once (`sent` map). Shared server code: `netlify/lib/push-core.mjs`. Device subscriptions are also kept in Blobs (`subs/{who}`, via `op:'sub'`). Wahat activities are skipped.
- Assignment push: wrapping `savePrep` and `Act.tkSave` sends an instant push to staff newly given a prep item or task. Notification links use `/?go=att:ID|act:ID|cal:ID|month:YYYY-MM` (handled by `goHandle`).
- Notices «اجتماع» template fills from the calendar (`ntEvList`, select `data-ntev`) and pre-selects the event's staff.
- Monthly summary: `msOpen(ym)` (home button `.msbar` for `can('reports')`), WhatsApp share via `msText`.
- Special permission `canX('notify')`: Google admins always; staff field `xNotify` ('1'/'0'/'' = auto, editable only by owners in the staff form); auto = names in `XC_NAMES` (إبراهيم مطيع، مشاري المرزوقي، سعود الخال، أحمد القطان). Sending notices (`ntOpen` buttons + `Act.ntOpen`) needs it.
- An activity photo album + Instagram post designer was built and then removed at the user's request (he didn't like it). Don't bring it back unless he asks.
- UI icons: no emoji in the interface. A MutationObserver (`icScan`/`icText`) swaps every emoji in rendered text for a custom line SVG (`IC` paths, `IC_MAP` emoji → icon + optional colour class `ic-green|red|amber|gold`, CSS `.ic`). Skipped: textarea/input/select/svg/canvas/`[data-noic]`, option text (emoji stripped), and single-emoji buttons inside the poster editor (`.psgrid`, stickers drawn on the poster). WhatsApp message text and poster artwork keep their emoji. When adding a new emoji to the UI, add it to `IC_MAP` (and a path to `IC` if needed).
- **تقرير القطاع بالشرائح** (`rpOpen`/`rpShow`/`rpData`/`rpSlides`, state `SLD` — `RP` is taken by the old reports module):
  - Button `.rpbar` on home, stats, reports for `can('reports')`. Head/owner choose البذور/المعالي/الكل; a lead is locked to his own `sec`. الواحات excluded.
  - Pick year + term (or whole year). Slides 1280×720 scaled in `#rpdeck`; arrows/swipe/Esc. PDF = `window.print()` with temp `@page{size:1280px 720px}` and `body.rpprint`.
  - Slides: cover, overview (vs last year), activities, activity log (7/slide), students, honor board, follow-up, staff, finance, term comparison (year only), sector comparison (الكل only), summary, thanks.
  - Design (per device, `localStorage['sas.rpd']` via `rpDz`/`rpDzSet`): theme light/warm/tint/dark (CSS vars on `.rpdeck.th-*`), color (sector or custom), title font, logo org/sector/both (`img('logo_'+sec)`), `off` = hidden slide keys (`RP_KEYS`).
  - Background pattern (`rpPatApply`, wraps `rpShow`/`rpOpen`): `pat` lines/logo/dots/grid/stars/waves/none (SVG masks `RP_PSVG`; logo = canvas tile from sector or org logo, `plogo`), `pst` 1–3 strength, `patAll` '1' = all slides (else cover only). Layer `.rppat` with `z-index:-1` inside `.rpslide{isolation:isolate}`. Logos use `object-fit:contain` + padding so they're never cropped.
- **التحكم بالموقع** (`scCard` in the admin/الإعدادات tab, `can('brand')`): saved in `settings/main` as `hideTabs`, `hideFeat`, `tabNames`. `tabsFor` is wrapped to hide/rename tabs (home, admin, me, myact, wahat can't be hidden); features (`SC_FEATS`) hidden via injected `#scCss` + guarded `Act` handlers.
- **قص فراغ الشعارات** (`lgTrimCanvas`): `shrinkImg(file,'logo')` crops transparent/solid-colour margins before saving. `lgFixOld` (runs for `can('brand')`) trims already-uploaded `logo*` once and saves with `trimmed:1`.
- **موقع المالية** (`finance/index.html` → `dist/finance/`, link https://eslahisatown.netlify.app/finance/):
  - Separate app (سلفة/استرداد requests, receipts, treasury, reports). `build.py` injects `CONFIG.firebase` and `CONFIG.heads` (= student admins) into the `firebase:null,`/`heads:[],` placeholders.
  - Same Firebase project; all its data lives in `fin_*` collections (the backend wraps `db.collection(p)` → `fin_`+p). Student-site data is untouched; the wildcard rule excludes `fin_*`.
  - Roles: finance admin = `salman.muteea@gmail.com` (+ `mushari.almarzooqi@gmail.com` TEMPORARILY for testing — remove from `CONFIG.admins` and `finAdmin()` in rules when he says so) (Google; `CONFIG.admins` + `finAdmin()` in rules). Requesters = student Google admins, staff with `perm` lead/head (or role text رئيس/مسؤول when perm missing), or staff field `xFin`='1' (owner-only select «الطلبات المالية»; '0' blocks). Same logic in `canFin()` (student site), `finOK()` (finance) and `finStaffOK()` (rules). Requesters see only «طلباتي».
  - Staff reach it from the student site: big card `finHero()` (`.finhero.finbar`) at the top of the «المالية» tab (always; `canFin()` users without the `finance` permission get the tab with only this card). On home/«صفحتي» it shows only during `FIN_HOME_MONTH` ('2027-02', the launch month the user chose). Same window so the login is shared; `fin_reqs/{uid}` is prefilled with name/phone/sid/sec. No anonymous login any more.
  - AI: `netlify/functions/ai.mjs` (`/api/ai`) via Netlify AI Gateway with `@anthropic-ai/sdk` (no keys; credits from the Netlify plan). Haiku for receipts/JSON, Sonnet for text, fallback between them; daily cap 150 (Blobs store `ai`). Receipt images: `netlify/functions/fin-file.mjs` (`/api/fin-file`, Blobs store `finfiles`, random 32-hex ids). Both check `verifyFin` (token must be able to read `fin_settings/main`). Shared code: `netlify/lib/fin-core.mjs`.
  - Push notifications (`pnReq`/`pnEnable`/`pnBar` in finance): `put('requests')` compares old vs new status. Requester → `fin_admin` (new سلفة, new استرداد, طلب إغلاق/review). Salman → requester `who` = `fin_reqs/{uid}.sid` or `'admin_'+uid` (same as the student site, so the same devices get it): approved / given / rejected / closed / returned for edits. Banner «فعّل الإشعارات» (dismiss = localStorage `fin.pnx`); iOS needs Add to Home Screen (`finance/manifest.webmanifest`, scope /finance/). `/api/push`: `who:'fin_admin'` subs require `verifyFinAdmin` (token can read `fin_private/ai`); a fin-admin-only token may `send` but not `plan`/other subs. `sw.js` click prefers a window on the same side (finance vs student).
  - Finance admin can delete any request in any status (`adminDel`: «حذف» on every card + details dialog), with options to also delete its receipts (+ images) and its treasury `tx` (`reqId`), and push «حُذف طلبك» to the requester. Requesters can still only withdraw their own pending requests.
  - **`firestore.rules` must be republished by hand in the Firebase console** after changes.
