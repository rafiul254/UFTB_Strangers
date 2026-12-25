# Fixes in this version
- Chat no longer dies after 20 minutes (room cleanup used creation time; now uses last activity)
- Senders no longer see every message twice (server echoed own messages back)
- Partner's session id is no longer leaked in messages (it allowed kicking/impersonating the partner)
- Only index.html, app.js, styles.css, uftb-mark.png are served (server.js, Dockerfile, .env were downloadable)
- Safety filter: removed heuristics that kicked users for "I am tired", "ami CSE te pori", "I can't handle this", "who are you voting for", etc.; added missing Banglish patterns ("tmr nam ki", "basa kothay", "amar fb id dao")
- Student-ID detection narrowed (7+ digit numbers or "my id is ..."); set STUDENT_ID_REGEX env var to UFTB's exact format, e.g. ^\d{7}$
- Join rate limit per IP (JOIN_LIMIT env, default 60/min) and MAX_PEOPLE cap (default 5000)
- Request body reader can no longer hang; exchanged IDs can't be overwritten; polling 650ms -> 1000ms

# New features in this version
- Optional university-email OTP verification (REQUIRE_VERIFICATION=true), email stored only as an HMAC hash
- Moderation page at /admin (ADMIN_TOKEN): live stats, recent reports with last 12 messages, ban/unban
- Reports include a snapshot of the last messages (disclosed in the report dialog)
- Optional department preference (DEPARTMENTS env); never shown to the partner; relaxes after 25s
- Interest matching also relaxes after 25s (before, people with rare interests could wait forever)
- Question of the day, random icebreaker chips and a dice button (English, Bangla and Banglish)
- Copy-ID button, save warning, and "Their ID" shown in the chat header after a mutual exchange
- render.yaml blueprint and rewritten DEPLOY.md

# Responsive design fixes
- Hero cards no longer overlap on phones (rebuilt in normal layout flow instead of absolute positioning)
- Single-column layout for tablets in portrait, softer headline spacing
- Larger, readable text on phones (previously 8-10px); 2-column interest grid on very small phones
- Cleaner header and chat bar on 320px screens; department dropdowns styled to match the design
- Verified with screenshots at 320, 360, 390, 430, 768, 1024, 1366 and 1920 px, with no horizontal scrolling

# Full layout, language and reliability pass
- Audited every screen (landing, waiting, chat, ID exchange, report, block, filter warning, disconnect, verification, admin) at 320, 360, 390, 430, 667x375 landscape, 768, 1024, 1366 and 1920 px in English and Bangla: no overlaps, clipping or sideways scrolling
- One global language setting (remembered) now translates the landing page, waiting screen, chat, popups and messages; Bangla icebreakers in Bangla mode
- Bangla typography: no negative letter-spacing (it broke conjunct letters), taller line height, Bengali font fallbacks
- Phones in landscape: compact chat header so Skip / Block / Report stay visible
- Bug fix: users who closed the tab are no longer matched with real students (ghost sessions are dropped after 15-30 s of silence); matched chats time out after 75 s of silence
- Bug fix: an expired session now shows a clear message instead of leaving the user stuck on the waiting screen
- Decorative card shadow no longer pokes outside the phone screen; admin buttons spaced

# v5: premium redesign
- New minimal home page and full-screen chat; side panel, banners, prompt chips and the student-ID exchange are gone (IDs are now plain chat text)
- Icebreaker button adds a question card for both people (50 questions, EN and BN, 10 s cooldown)
- EN | বাংলা switch (no "UI" wording) and light / dark theme on every screen, including /admin; both remembered
- Rewritten front end as small ES modules under public/; server serves only public/ with an extension allowlist
- Restyled admin page; waiting, leave, block, report and verification sheets; inline "chat ended" notice
- Tests with node:test (29): server, i18n, landing, chat helpers, admin, verification
- Fixed: a variable named hit shadowed the rate-limit helper and would have broken verification and admin sign-in

# v6: live feel, install, share
- Typing dots and a "Seen" tag (new endpoints `/api/typing` and `/api/seen`; messages now carry ids)
- Gentle generated sounds (match, message, icebreaker) and short haptics, with one Sound & haptics switch on the home page and in the chat menu
- Tab title `(1) New message · UFTB_strangers` while the tab is hidden or unfocused
- Installable PWA: manifest, service worker, icons (including maskable), install button and an iPhone hint
- Three icebreaker suggestions after 20 seconds of silence (`/api/icebreakers`), with a shuffle button
- Share button: native share sheet with the story image, or a sheet with Facebook, download and copy link; invite link on the waiting screen; Open Graph preview image for Facebook links
- Skeleton shimmer while loading; pending and failed message states with a retry link
- 42 automated tests; 18 browser checks for the new features
