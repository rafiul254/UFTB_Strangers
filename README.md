<div align="center">

<img src="public/img/uftb-mark.png" alt="UFTB crest" width="120">

# UFTB_strangers

**Anonymous one-to-one campus chat for students of the University of Frontier Technology, Bangladesh.**

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A5%2018-339933?logo=node.js&logoColor=white)
![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)
![Status](https://img.shields.io/badge/status-pilot-orange)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](#contributing)

*Meet a mind. Not a profile.*

</div>

---

UFTB_strangers pairs two students at random for a text conversation. Nobody sees a name, address, profile or social account. If both want to meet, they can type their university student ID in the chat, which is the only identity detail allowed.

> **Status:** pilot. This is an independent student project, not an official UFTB service unless the university authorizes it.

## Features

- **Minimal by design:** one headline and one button on the home page; a clean full-screen chat with nothing else on it.
- **Random matching** with optional interests and an optional department preference. Preferences relax after about 25 seconds, so nobody waits forever.
- **Icebreaker button:** tap 🎲 and a question card appears for both people (25 English and 25 Bangla questions, one every 10 seconds).
- **English / বাংলা switch** and **light / dark theme**, both remembered, on every screen.
- **Live feel:** typing dots, a “Seen” tag under your last read message, a gentle match sound, a soft message sound plus a `(1) New message` tab title when you are in another tab, short haptic taps on phones (one switch controls sound and haptics), and a retry link when a message fails to send.
- **Smart first message:** after 20 seconds of silence, three icebreaker suggestions appear; tap one to send it.
- **Installable app (PWA):** add it to your home screen (Android/desktop install button, iPhone “Add to Home Screen” hint). Static files are cached for fast reloads; chats are never cached.
- **Share card:** a Share button opens the phone's share sheet with a ready-made story image (Facebook, Messenger, WhatsApp), or a fallback sheet with Facebook, download and copy-link options. Links show a branded preview image.
- **Skeleton loaders** while the page and admin panel load.
- **Safety:** a server-side filter ends the chat if names, addresses, social handles, links, emails or phone numbers are requested or shared. Only a student ID may be typed.
- **Controls:** skip, block (30 days) and report with a reason; reports send the last 12 messages to moderators.
- **Optional university-email verification** (6-digit code, only a hash is stored) and a password-protected moderation page at `/admin`.
- **Responsive and accessible:** tested from 320 px phones to 1920 px desktops, landscape phones included, with native dialogs and reduced-motion support.

## How it works

```mermaid
flowchart LR
    A["Student A browser"]
    B["Student B browser"]
    M["Moderator page (/admin)"]
    E["Brevo email API (optional)"]

    subgraph S["Node.js server (single instance)"]
        direction TB
        API["HTTP API"]
        Q["Matching queue"]
        F["Safety filter"]
        R["Chat rooms (in memory)"]
        V["Verification and rate limits"]
        API --> Q
        API --> F
        API --> R
        API --> V
    end

    A -->|"HTTPS polling"| API
    B -->|"HTTPS polling"| API
    M -->|"Bearer token"| API
    V -.->|"one-time code"| E
```

```mermaid
stateDiagram-v2
    [*] --> Home
    Home --> Verifying: email check enabled
    Verifying --> Waiting: code confirmed
    Home --> Waiting: start chatting
    Waiting --> Home: cancel
    Waiting --> Chatting: match found
    Chatting --> Waiting: skip, block or report
    Chatting --> Ended: partner leaves or rule broken
    Ended --> Waiting: find someone new
    Ended --> Home: home
    Chatting --> Home: leave
```

```mermaid
sequenceDiagram
    participant A as Student A
    participant S as Server
    participant B as Student B

    A->>S: Join (interests, optional token)
    B->>S: Join (interests, optional token)
    S-->>A: Matched in an anonymous room
    S-->>B: Matched in an anonymous room
    A->>S: Send message
    S->>S: Run safety filter
    alt Message is clean
        S-->>B: Deliver message
    else Rule violation
        S-->>A: Chat ended notice
        S-->>B: Chat ended notice
    end
    B->>S: Tap icebreaker
    S-->>A: Question card
    S-->>B: Question card
```

```mermaid
flowchart TD
    M["New message"] --> L{"1 to 1000 characters?"}
    L -- No --> X1["Rejected"]
    L -- Yes --> P{"Name, address, social or contact pattern?"}
    P -- Yes --> K["Close chat for both users"]
    P -- No --> R{"Within rate limit?"}
    R -- No --> X2["Ask user to slow down"]
    R -- Yes --> D["Deliver to partner"]
```

## Tech stack

Node.js 18+ (plain `http`, no dependencies) · vanilla HTML, CSS and ES modules · HTTPS polling (about one request per second per active user) · in-memory state (single instance) · optional Brevo email API · tests with `node:test`.

## Project structure

```
UFTB_strangers/
├── server.js            # API, matching, safety filter, verification, admin API, static files
├── public/
│   ├── index.html       # app shell, views and dialogs
│   ├── sw.js · manifest.webmanifest   # installable app (service worker and manifest)
│   ├── admin.html       # moderation page
│   ├── css/             # tokens (light/dark), base, landing, chat, admin
│   ├── js/              # app, landing, chat, ui, i18n, strings, api, verify, admin ...
│   └── img/             # crest, app icons, og-image.png (link preview), share-story.png
├── test/                # node:test suites (server, i18n, landing, chat, admin, verify)
├── docs/superpowers/    # design spec and implementation plan
├── Dockerfile · render.yaml · DEPLOY.md · CHANGES.md · LICENSE
```

## Quick start

```bash
git clone https://github.com/rafiul254/UFTB_strangers.git
cd UFTB_strangers
npm start          # http://localhost:3000
npm test           # runs the test suites
```

No `npm install` is needed. Open the site in two browser profiles to try matching.

## Configuration

All settings are optional environment variables.

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | Port to listen on (set by most hosts). |
| `JOIN_LIMIT` | `60` | Joins per minute per IP. Use `600` on campus Wi-Fi, where many students share an IP. |
| `MAX_PEOPLE` | `5000` | Maximum concurrent sessions. |
| `DEPARTMENTS` | off | Comma list such as `IRE,CSE,ICT`; enables the optional department preference. |
| `ADMIN_TOKEN` | off | Enables `/admin`. Use a long random value. |
| `HASH_SECRET` | random | Needed when verification is on, so tokens and bans survive restarts. |
| `REQUIRE_VERIFICATION` | `false` | Require a university-email code before chatting. |
| `EMAIL_DOMAINS` | `uftb.ac.bd` | Allowed email domains (subdomains accepted). |
| `EMAIL_MODE` | `console` | `console` prints codes in the log (testing only); `brevo` sends real emails. |
| `BREVO_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME` | none | Brevo credentials; `EMAIL_FROM` must be a verified sender. |

Never commit secrets; set them in your host's dashboard.

## Share preview and install notes

- The link preview (`og:image`, `og:url` in `public/index.html`) points to `https://uftb-strangers.onrender.com`. If you change the domain, update those two tags. After a change, refresh Facebook's cache with the Sharing Debugger.
- The installable app needs HTTPS (Render provides it). When you change many static files, bump `CACHE` in `public/sw.js` so users get the new version straight away.
- Haptics use `navigator.vibrate`, which Android browsers support; iPhone Safari ignores it. Sounds start after the first tap or key press, as browsers require.

## Deployment

A server application: static hosts such as GitHub Pages will not work. Run **one instance** on an always-on Node host. A `render.yaml` blueprint and a `Dockerfile` are included; see [DEPLOY.md](DEPLOY.md). Health check: `GET /health`.

## Moderation

Set `ADMIN_TOKEN`, open `https://<your-domain>/admin`, sign in, review reports (with the last 12 messages), and ban or unban users. Bans apply to the verified email when verification is on; without verification they are easy to bypass.

## Privacy

- Messages exist only in server memory and are deleted when the chat ends.
- A reported chat keeps its last 12 messages for moderators; the report sheet says so.
- Verification emails are stored only as a keyed hash and never shown to other students.
- Student IDs are plain chat text and are **not verified**.
- Queues, reports and bans reset when the server restarts.

The code is open source, so the filter rules are public; security does not depend on secrecy.

## Known limitations

- No text filter catches everything; keep Report and Block easy to reach.
- Single instance only: state lives in process memory.
- Free hosting sleeps and restarts; active chats are lost when that happens.
- Polling, not WebSockets: simple and reliable at pilot scale.
- Obtain university authorization and a moderation policy before a campus-wide launch.

## Roadmap

- [ ] Persistent bans and reports (Redis or PostgreSQL)
- [ ] WebSockets and multi-instance support
- [ ] Verified link between email and student ID with university cooperation
- [ ] Automatic temporary suspension after repeated reports
- [ ] Web push notifications for replies when the tab is closed

## Contributing

Fork, create a branch, commit, open a pull request. Open an issue first for bigger changes and keep the project dependency-free. Report security problems privately to the developer.

## Developer

<table>
  <tr>
    <td align="center"><a href="https://github.com/rafiul254"><img src="https://github.com/rafiul254.png" width="100" alt="Rafi"><br><b>Rafi</b></a><br>Developer and maintainer</td>
    <td>B.Sc. student, IoT and Robotics Engineering<br>University of Frontier Technology, Bangladesh<br>GitHub: <a href="https://github.com/rafiul254">@rafiul254</a></td>
  </tr>
</table>

## License

Released under the [MIT License](LICENSE). Copyright (c) 2026 Rafi

<div align="center"><sub>Made for the University of Frontier Technology, Bangladesh.</sub></div>
