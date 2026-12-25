# UFTB_strangers Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the approved premium redesign: minimal landing and chat, no ID exchange, icebreaker cards, EN/বাংলা switch, light/dark theme, restyled admin.

**Architecture:** Keep `server.js` (HTTP + in-memory state) and change only what the spec requires. Replace the client with small hand-written ES modules under `public/`, styled by one token file with light and dark values. No build step, no dependencies.

**Tech Stack:** Node >= 18 (`node:test` for tests), vanilla HTML/CSS/ES modules, native `<dialog>`.

**Spec:** `docs/superpowers/specs/2026-12-20-uftb-strangers-redesign-design.md`

## Global Constraints
- Zero runtime dependencies; Node >= 18; single instance; no inline scripts or styles (CSP `'self'`).
- Static files only from `public/`; allowed extensions: `html css js mjs png svg ico`.
- Language switch label is exactly `EN` and `বাংলা` (never "UI"); theme switch is an icon button; both on every screen including `/admin`.
- Storage keys: `uftbLang` (`en`|`bn`), `uftbTheme` (`light`|`dark`), `uftbVisitor` (random id), `uftbToken` (verification).
- Chat header text: "Anonymous student". Trust strip: "Anonymous", "Only your student ID can be shared", "No chat history".
- Icebreaker cooldown 10 000 ms per room; pool 25 EN + 25 BN on the server.
- Inputs font-size >= 16px; tap targets >= 44px; honour `prefers-reduced-motion`; use `dvh` and safe-area insets.
- Removed everywhere: ID exchange (UI, API, docs, `STUDENT_ID_REGEX`), side panel, welcome note, question-of-the-day banner, prompt chips.
- Tested matrix: widths 320, 360, 390, 430, 667x375, 768, 1024, 1366, 1920 x {light, dark} x {EN, BN}.

## Review Focus
1. Partner leaves or session expires while the user is typing: typed text is kept, inline notice appears, no blank screen or exception. (Task 4, 5)
2. Icebreaker tapped repeatedly: one card per 10 s, friendly toast on the rest, no duplicate cards. (Task 1, 4)
3. Language or theme switched mid-chat: messages stay, no flash, every visible string changes. (Task 2, 4)
4. Typing "2301012" or "my id is 2301012" is delivered; "01712345678", "what is your name", "@handle" still end the chat. (Task 1)
5. Very long unbroken text, emoji and Bangla never overflow a bubble; reading history is not yanked to the bottom by new messages ("New messages" pill instead). (Task 4)

---

### Task 1: Server changes (exchange removed, icebreaker, public/ static)
**Files:** Modify `server.js`, `package.json` (`"test": "node --test test/"`); Create `test/server.test.js`; Move static files to `public/` in Task 2 (server reads `public/` from this task on).
**Interfaces:**
- Produces: `POST /api/icebreaker {sid, lang:'en'|'bn'}` -> `200 {ok:true}` | `409 {error:'no_room'}` | `429 {error:'cooldown', retryIn:number}`. Adds room message `{from:'system', kind:'icebreaker', text, time}`.
- Produces: `GET /api/state` `messages: [{text, time, kind?:'icebreaker'}]` (partner and system messages, never the caller's own). No `exchange` field.
- Removes: `POST /api/id-exchange`, `{requiresExchange}` responses, `STUDENT_ID_REGEX`.
- [ ] **Step 1:** `git init` the working copy and commit the current files as the baseline.
- [ ] **Step 2: Write failing tests** in `test/server.test.js` (start `server.js` with `PORT=0`-style free port and `JOIN_LIMIT=100000`, helper `join(a,b)` returns two matched sids): `icebreaker_adds_card_for_both_users`, `icebreaker_cooldown_returns_429`, `icebreaker_without_room_is_409`, `student_id_text_is_delivered` (assert `"my id is 2301012"` and `"2301012"` give `{ok:true}`), `phone_and_name_and_handle_are_blocked` (`01712345678`, `what is your name`, `@rafi_254` -> `{blocked:true}`), `id_exchange_endpoint_is_gone` (404), `static_allowlist` (`/server.js` 404, `/%2e%2e/server.js` 404, `/` 200).
- [ ] **Step 3: Run** `node --test test/` -> expect FAIL on the new behaviours.
- [ ] **Step 4: Implement** in `server.js`: `ICEBREAKERS = {en:[25 strings], bn:[25 strings]}`; handler for `/api/icebreaker` using `room.lastIcebreaker`; delete `requiresStudentIdExchange` and the exchange route/state; serve static files from `path.join(ROOT,'public')` via `resolvePublic(urlPath): string|null` (decode, reject `..`, allowlist extensions, `/` -> `index.html`, `/admin` -> `admin.html`); content types for `.mjs` = `text/javascript`.
- [ ] **Step 5: Run** `node --test test/` -> all PASS.
- [ ] **Step 6: Commit** `git commit -am "server: icebreaker, remove id exchange, serve public/"`.

### Task 2: Foundation (public/ layout, theme, i18n)
**Files:** Create `public/index.html` (shell only), `public/css/tokens.css`, `public/css/base.css`, `public/js/theme.js` (classic, in `<head>`), `public/js/strings.mjs`, `public/js/i18n.mjs`, `public/img/uftb-mark.png`; Test `test/i18n.test.mjs`.
**Interfaces:**
- `theme.js`: `window.UFTBTheme = { get(): 'light'|'dark', set(t), toggle() }`; sets `html[data-theme]` before first paint and updates `meta[name=theme-color]`.
- `strings.mjs`: `export const STRINGS = { en: {key: string}, bn: {key: string} }` (pure data).
- `i18n.mjs`: `getLang()`, `setLang(l)`, `t(key, vars?) -> string`, `applyI18n(root = document)` (handles `data-i18n`, `data-i18n-placeholder`, `data-i18n-aria`), `onLangChange(fn)`. Default language from `navigator.language`.
- Top bar markup shared by all pages: `#langSwitch` (two buttons `data-lang`), `#themeBtn`.
- [ ] **Step 1: Write failing tests** `i18n.test.mjs`: `en_and_bn_have_identical_keys`, `no_value_is_empty`, `bn_values_contain_bengali_script_unless_brand` (allow list: brand names, `EN`), `no_value_contains_the_word_UI`, `every_data_i18n_key_in_html_and_mjs_exists` (regex scan of `public/`).
- [ ] **Step 2: Run** `node --test test/` -> FAIL.
- [ ] **Step 3: Implement** tokens (light + dark colour, radius, spacing, shadow, type scale; UFTB navy/green), base reset, top bar, buttons, sheet (`<dialog>`) and toast styles, `theme.js`, `strings.mjs` (every string from Tasks 3-5 with Bangla written by the builder), `i18n.mjs`.
- [ ] **Step 4: Run** tests -> PASS; open the shell in a headless browser at 390px in all four theme/language combos and confirm top bar fits at 320px.
- [ ] **Step 5: Commit.**

### Task 3: Landing view
**Files:** Modify `public/index.html`; Create `public/css/landing.css`, `public/js/landing.mjs`.
**Interfaces:** Consumes `t`, `applyI18n`, `GET /api/config`. Produces `initLanding({onStart(options)})` where `options = {interests: string[], dept: string, deptPref: 'any'|'same'|'different'}`; DOM ids `#view-landing #startBtn #interestsToggle #interestGrid #deptRow #deptSel #deptPref`; sheets `#sheet-rules #sheet-privacy` opened by footer links.
- [ ] **Step 1: Write failing test** (`test/landing.test.mjs`, jsdom-free): `collectOptions` pure function returns max 6 interests and a valid `deptPref`; asserts a 7th interest is ignored.
- [ ] **Step 2: Run** -> FAIL. **Step 3: Implement** landing markup/CSS per spec Goal 1 (interests collapsed behind a toggle with a count badge; implicit consent line linking to rules; no checkbox). **Step 4: Run** -> PASS; screenshot at 320/390/768/1366.
- [ ] **Step 5: Commit.**

### Task 4: Waiting and chat views
**Files:** Create `public/js/api.mjs`, `public/js/ui.mjs`, `public/js/chat.mjs`, `public/js/app.mjs`, `public/css/chat.css`; Modify `public/index.html`; Test `test/chat.test.mjs`.
**Interfaces:**
- `api.mjs`: `api(path, body?) -> Promise<{status, ...json}>`; `visitorId(): string`.
- `ui.mjs`: `openSheet(id)`, `closeSheet(id)`, `toast(key)`, `confirmSheet({titleKey, bodyKey, confirmKey, tone}) -> Promise<boolean>`.
- `chat.mjs`: `createThread(el)` returning `{addMine(text), addTheirs(text,time), addCard(text), showEnded(reason), clearEnded(), isNearBottom()}`; pure `formatTime(ms, lang)`.
- DOM ids: `#view-waiting #cancelWait #view-chat #backBtn #menuBtn #skipBtn #blockBtn #reportBtn #thread #msgInput #sendBtn #iceBtn #newPill #endedNotice #againBtn #homeBtn`; sheets `#sheet-leave #sheet-block #sheet-report`.
- [ ] **Step 1: Write failing tests**: `format_time_is_localised`, `thread_keeps_text_when_ended` (draft stays in input), `new_pill_only_when_scrolled_up`, `icebreaker_429_shows_cooldown_toast` (api stubbed).
- [ ] **Step 2: Run** -> FAIL. **Step 3: Implement** state machine in `app.mjs` (`landing -> waiting -> chat -> ended`), polling every 1000 ms with `visibilitychange` catch-up, send flow (`blocked` -> ended notice with the filter message), skip (immediate), block (confirm), report (reason sheet), leave (confirm), icebreaker button -> `POST /api/icebreaker` then rely on state poll to render the card. **Step 4: Run** tests -> PASS; two-browser smoke test: match, exchange messages with long unbroken text and Bangla, icebreaker, partner skips, session expiry (server stopped).
- [ ] **Step 5: Commit.**

### Task 5: Verification, errors, session expiry
**Files:** Modify `public/js/app.mjs`, `public/index.html`, `public/js/strings.mjs`; Create sheet `#sheet-verify`.
**Interfaces:** Consumes `POST /api/verify/request|confirm`, join errors `verification_required`, `suspended`, 429, 503, state 404 `Session expired`.
- [ ] **Step 1: Write failing test** `error_codes_map_to_string_keys` (pure `errorKey(status, code) -> key`). **Step 2: Run** -> FAIL. **Step 3: Implement** the verify sheet (email -> code), suspended/expired/network sheets and toasts, all via `t()`. **Step 4: Run** -> PASS; run with `REQUIRE_VERIFICATION=true EMAIL_MODE=console` and complete the flow once.
- [ ] **Step 5: Commit.**

### Task 6: Admin restyle
**Files:** Move `admin.html`, `admin.js` -> `public/admin.html`, `public/js/admin.mjs`; Create `public/css/admin.css`.
**Interfaces:** Same API as today; top bar has `#themeBtn` (no language switch).
- [ ] **Step 1:** Write `test/admin.test.mjs`: `admin_disabled_without_token` (404 on `/api/admin/overview`), `admin_requires_bearer` (401), `admin_overview_shape` (keys `presence waiting activeRooms reports bans`). **Step 2:** run -> PASS/FAIL as the server dictates. **Step 3:** restyle with tokens; cards for stats, report list with message snapshot, ban/unban. **Step 4:** screenshot light/dark at 390 and 1366. **Step 5:** commit.

### Task 7: Visual audit and fixes
**Files:** Harness outside the repo (`/tmp/shot`), updated to the new DOM ids.
- [ ] **Step 1:** Run the overflow/clipping audit over the full matrix; expected output `issues: 0`. **Step 2:** View contact sheets for every screen (landing, waiting, chat with long text, icebreaker card, sheets, ended notice, admin) in light and dark, EN and BN; fix contrast or layout problems found. **Step 3:** Re-run until clean. **Step 4:** commit.

### Task 8: Docs and release
**Files:** Modify `README.md`, `DEPLOY.md`, `CHANGES.md`, `Dockerfile`, `render.yaml`, `.gitignore`.
- [ ] **Step 1:** Update docs (remove exchange and `STUDENT_ID_REGEX`, new file layout, theme/language switches, icebreaker, admin URL and `ADMIN_TOKEN` steps; refresh Mermaid diagrams). **Step 2:** Dockerfile copies `public/` and `server.js`. **Step 3:** `npm test` all PASS; build `UFTB_strangers_v5.zip`. **Step 4:** final commit; hand over with the list of builder calls.
