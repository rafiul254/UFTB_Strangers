# UFTB_strangers Redesign: Design

## Intent
UFTB_strangers should feel like a calm, premium, trustworthy product that about 1000 UFTB students open without thinking. Reference for the level of restraint: twostrangers.bd (one headline, one button, a short trust line; everything else appears only when needed). The owner (Rafi) approved this design on 2026-12-20, with two additions: a plain EN / বাংলা switch (no "UI" wording) and a light/dark theme switch.

## Goals
1. **Landing:** brand bar, headline, one primary "Start chatting" button, collapsed optional "Interests" (and "Department" when DEPARTMENTS is set), a three-line trust strip (Anonymous · Only your student ID can be shared · No chat history), footer links that open "How it works" and "Privacy" sheets. The anonymity rules live here, not in the chat.
2. **Chat:** full-screen. Thin header: back arrow (asks "Leave this chat?"), "Anonymous student" with a connection dot, a ⋯ menu (Skip, Block, Report). Body: messages and typing dots only. Composer: 🎲 button, input, send.
3. **Icebreaker:** tapping 🎲 adds a question card to the chat for both people (server picks it, in the sender's current language). One per 10 seconds per room.
4. **Student IDs:** the ID-exchange feature is removed everywhere (UI, API, docs, env var). Students may type their ID as normal text. Names, addresses, social handles, links, emails and phone numbers stay blocked and still end the chat.
5. **Partner leaves / chat ends:** a quiet inline notice at the end of the thread with "Find someone new" and "Home" buttons. No popup.
6. **Language:** one segmented switch labelled `EN | বাংলা` in the top bar of every screen. Global, remembered, covers every string including sheets, toasts and system cards. First visit follows the browser language (bn* = Bangla, otherwise English).
7. **Theme:** one sun/moon icon button in the top bar of every screen (including /admin). Light and dark, remembered; first visit follows the OS setting. No flash of the wrong theme on load.
8. **Admin:** same `/admin` address and token sign-in, restyled with the same tokens and the theme switch.

## Non-goals
Frameworks or a build step, WebSockets, accounts, saved chats, new moderation features, images/voice, translating user messages or the admin page.

## Anti-goals (failure even if it "works")
Any UI that shows or implies identity; clutter inside the chat; horizontal scroll or overlapping elements at any tested size; a dark theme with unreadable text; a language switch that leaves English or Bangla behind on any screen; claiming student IDs are verified.

## Constraints
- Node >= 18, zero runtime dependencies, single instance, Render free tier, no inline scripts or styles (Content-Security-Policy `'self'`).
- Static files are served only from `public/` with an extension allowlist.
- Keep: safety filter, rate limits, ghost-session cleanup (15 s waiting / 75 s chatting silence), optional email verification, optional departments, reports with last-12-message snapshot, bans, admin API, MIT license, English/Bangla.
- Tested sizes: 320, 360, 390, 430, 667x375, 768, 1024, 1366, 1920; light and dark; EN and BN.

## Approaches considered
- **A. Patch the current client.** Smallest diff, but the client is dense one-line code with two language systems and removed features woven through it; every patch risks regressions. Rejected.
- **B. Rewrite the client by hand in plain HTML/CSS/JS ES modules, keep the server.** Small focused files, no build step, deploys on Render unchanged. **Chosen** (a "how" call made by the builder; the owner handed over the how).
- **C. React/Vite.** Adds a build step and dependencies the project does not need. Rejected.

## Design decisions (builder's calls, owner can change)
- Theme: CSS variables on `:root[data-theme]`; tiny `theme.js` loaded in `<head>` sets the attribute before paint. UFTB navy `#0b2a5b`-family and green `#00a651` accents; dark surfaces deep navy. The crest sits on a white rounded badge in dark mode.
- Sheets/dialogs use the native `<dialog>`; bottom sheet on phones, centered card on desktop.
- Skip is immediate; Block and Leave ask for confirmation; Report asks for a reason.
- New-message pill ("↓ New messages") when the reader has scrolled up.
- Inputs are >= 16 px (no iOS zoom), targets >= 44 px, `prefers-reduced-motion` respected, safe-area insets and `dvh` used.
- Icebreaker pool: 25 English and 25 Bangla/Banglish questions, held on the server.

## Left to the builder
Exact spacing, copy polish, Bangla wording (written by the builder), animation details.
