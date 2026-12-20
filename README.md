<div align="center">

<img src="uftb-mark.png" alt="UFTB crest" width="120">

# UFTB_strangers

**Anonymous one-to-one campus chat for students of the University of Frontier Technology, Bangladesh.**

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A5%2018-339933?logo=node.js&logoColor=white)
![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)
![Status](https://img.shields.io/badge/status-pilot-orange)
![Open Source](https://img.shields.io/badge/open%20source-yes-blue)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](#contributing)

*Meet a mind. Not a profile.*

</div>

---

UFTB_strangers pairs two students at random for a text conversation. Neither side sees a name, address, profile or social account. **No registration or student ID is needed to start chatting. Student IDs are not exchanged in the app.**

> **Status:** pilot / early release. This is an independent student project and is not an official UFTB service unless the university authorizes it.

## Table of contents

- [Features](#features)
- [How it works](#how-it-works)
- [How anonymity works](#how-anonymity-works)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Deployment](#deployment)
- [Moderation](#moderation)
- [Privacy and data handling](#privacy-and-data-handling)
- [Known limitations](#known-limitations)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [Developer](#developer)
- [License](#license)

---

## Features

**Chat**
- Live random matching with optional interest tags (tech, music, movies, gaming, books, campus life, career, food, sports).
- Text-only chat in any language, with an English / বাংলা interface toggle. The interface toggle does not change chat language or matching.
- Light / dark theme toggle.
- Skip, block and report controls.
- Icebreaker button cycles through preset questions in the selected interface language and inserts a question into the chat.
- Live online counter.

**Safety and anonymity**
- Server-side filter for common requests or disclosures of names, addresses, social handles, links, phone numbers and student IDs. A detected violation ends the chat for both people immediately and shows a warning popup.
- Student IDs cannot be exchanged in the app. Do not share student IDs, names, addresses, social/contact details or links in chat.
- Per-session message rate limit, request-size cap, Content-Security-Policy and other security headers. Message text is rendered with `textContent`, never as HTML.

**Moderation**
- Token-protected dashboard at `/admin` with live statistics and recent report reasons. It does not show chat transcripts or provide ban / unban actions.

**Design**
- UFTB crest and a navy and green theme that follows the university's visual identity. Responsive for phones and desktops.

---

## How it works

### Architecture

```mermaid
flowchart LR
    A["Student A browser"]
    B["Student B browser"]
    M["Admin dashboard (/admin)"]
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
    M -->|"Admin session cookie"| API
    V -.->|"one-time code"| E
```

### Chat lifecycle

```mermaid
stateDiagram-v2
    [*] --> Landing
    Landing --> Verifying: email check enabled
    Verifying --> Waiting: code confirmed
    Landing --> Waiting: join queue
    Waiting --> Landing: cancel
    Waiting --> Chatting: match found
    Chatting --> Waiting: skip, block or report
    Chatting --> Landing: leave or rule violation
    Landing --> [*]
```

### Matching and messaging

```mermaid
sequenceDiagram
    participant A as Student A
    participant S as Server
    participant B as Student B

    A->>S: Join (interests, optional token)
    B->>S: Join (interests, optional token)
    S-->>A: Matched in an anonymous room
    S-->>B: Matched in an anonymous room
    A->>S: Send message or request an icebreaker
    S->>S: Run safety filter on user message
    alt Message is clean
        S-->>B: Deliver message / icebreaker
    else Rule violation
        S-->>A: Warning popup
        S-->>B: Connection lost
    end
```

### Message safety pipeline

```mermaid
flowchart TD
    M["New message"] --> L{"1 to 1000 characters?"}
    L -- No --> X1["Rejected"]
    L -- Yes --> P{"Name, address, student ID, social or contact pattern?"}
    P -- Yes --> K["Close chat for both users"]
    P -- No --> R{"Within rate limit?"}
    R -- No --> X2["Ask user to slow down"]
    R -- Yes --> D["Deliver to partner"]
```

---

## How anonymity works

| Allowed | Not allowed |
| --- | --- |
| Normal conversation on any topic | Asking for or sharing a real name |
| Choosing interests | Asking for or sharing an address or location |
| Chatting in any language | Sharing a student ID, social media handle, link, email or phone number |

Student IDs are not collected or exchanged in the chat. A student who wants to keep chatting should continue anonymously in the app; it does not reveal student IDs.

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Runtime | Node.js 18 or newer (tested on 20 and 22) |
| Backend | Plain Node `http` server, no external dependencies |
| Frontend | Vanilla HTML, CSS and JavaScript |
| Transport | HTTPS polling (about one request per second per active user) |
| State | In memory (single instance) |
| Email (optional) | Brevo transactional email API |

---

## Project structure

```
UFTB_strangers/
├── server.js        # HTTP server, matching, filters, admin API
├── index.html       # Main application page
├── app.js           # Client logic (chat, language, theme and icebreakers)
├── styles.css       # UFTB-themed styles
├── admin.html       # Admin dashboard page
├── admin.js         # Admin dashboard logic
├── admin.css        # Admin dashboard styles
├── uftb-mark.png    # University crest
├── Dockerfile       # Container build
├── render.yaml      # Render blueprint
├── package.json
├── DEPLOY.md        # Deployment guide
├── CHANGES.md       # Change log
├── LICENSE          # MIT License
└── README.md
```

---

## Quick start

```bash
git clone https://github.com/rafiul254/UFTB_strangers.git
cd UFTB_strangers
npm start
```

Open `http://localhost:3000`. To test matching, open the site in two different browser profiles or devices. Tick the privacy checkbox in both and start chatting.

No `npm install` is needed because the project has no dependencies.

---

## Configuration

All settings are optional environment variables.

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | Port to listen on (set automatically by most hosts). |
| `JOIN_LIMIT` | `60` | Maximum joins per minute per IP. Raise it (for example `600`) because campus networks share IPs. |
| `MAX_PEOPLE` | `5000` | Maximum concurrent sessions. |
| `STUDENT_ID_REGEX` | loose rule | Student IDs are not used for exchange; do not enable an ID-collection or exchange flow. |
| `DEPARTMENTS` | off | Comma-separated list, for example `IRE,CSE,ICT`. Enables the optional department preference. |
| `ADMIN_TOKEN` | off | Enables the `/admin` dashboard. Use a long random value. |
| `HASH_SECRET` | random | Required in production so verification tokens and bans survive restarts. |
| `REQUIRE_VERIFICATION` | `false` | Require a university-email code before chatting. Chat should not require a student ID. |
| `EMAIL_DOMAINS` | `uftb.ac.bd` | Allowed email domains (subdomains are accepted). |
| `EMAIL_MODE` | `console` | `console` prints codes to the log (testing only); `brevo` sends real emails. |
| `BREVO_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME` | none | Brevo credentials. `EMAIL_FROM` must be a verified sender. |

Never commit secrets to the repository. Set them in your hosting provider's dashboard.

---

## Deployment

This is a server application, so static hosts such as GitHub Pages will not work. It needs a Node.js host running **a single instance**.

The repository includes a `render.yaml` blueprint and a `Dockerfile`. See [DEPLOY.md](DEPLOY.md) for the full step-by-step guide, including keeping a free Render service awake and configuring the admin dashboard.

Health check endpoint: `GET /health`

### Optional free Render keep-awake monitor

1. Create a free UptimeRobot account and choose **Add New Monitor**.
2. Select **HTTP(s)**, name it `UFTB_strangers`, and set the URL to `https://uftb-strangers.onrender.com/health`.
3. Set the check interval to **5 minutes** and add an email alert.
4. Save it and confirm the endpoint returns HTTP 200 with `{"status":"ok"}`.

A successful request every five minutes should reset Render's 15-minute idle timer while the monitor is reaching the service. This is a workaround, **not an uptime guarantee**: monitor failures, Render restarts, or service suspension can still cause downtime. Free instance hours are shared across the Render workspace. For reliable always-on availability, use an always-on paid compute plan.

---

## Moderation

1. Set `ADMIN_TOKEN` in the environment.
2. Open `https://<your-domain>/admin` and sign in with the token.
3. Review live statistics and recent report reasons.

The current dashboard does not include the last 12 messages of a reported chat or ban / unban actions. Reports contain the selected reason and timestamp only; they are held in memory and are not a staffed moderation queue. Establish a human safety-escalation route before a wide launch.

---

## Privacy and data handling

- Chat messages are held in server memory only and are deleted when a room ends. They are never written to disk.
- Reports retain the selected reason and timestamp, not reported chat messages.
- Student IDs are not collected or exchanged by the chat flow.
- Verification emails, if configured in a deployment, are handled according to that deployment's settings.
- Reports, queues and presence data reset when the server restarts.

The code is open source, so the safety filter rules are public. Security does not depend on keeping them secret: filtering runs on the server, but the pattern-based filter cannot catch every misspelled, coded or indirect disclosure.

---

## Known limitations

- **No text filter can catch everything.** Misspellings, code words and indirect hints can bypass it, and some harmless text may be flagged. Keep Report and Block easy to reach.
- **Student IDs are not exchanged.** No ID is needed to start chatting and the app does not reveal an ID to either person.
- **Single instance only.** Queues, rooms and bans live in process memory, so running several replicas would split users into separate groups.
- **Free hosting sleeps.** Active chats are lost when a free instance restarts or spins down. A monitoring ping may prevent idle spin-down while it reaches the service but cannot guarantee continuous availability.
- **Polling, not WebSockets.** It is simple and reliable at pilot scale but uses more requests than a socket-based design.

Obtain university authorization and define a moderation and privacy policy before announcing the service campus-wide.

---

## Roadmap

- [ ] Persistent bans and reports (Redis or PostgreSQL)
- [ ] WebSocket transport and multi-instance support
- [ ] Verified link between email and student ID with university cooperation (only if the feature is intentionally reintroduced and approved)
- [ ] Automatic temporary suspension after repeated reports
- [ ] Department and batch based matching modes
- [ ] Automated tests and CI

---

## Contributing

Contributions are welcome.

1. Fork the repository.
2. Create a branch: `git checkout -b feature/your-feature`
3. Commit your changes: `git commit -m "feat: describe your change"`
4. Push the branch and open a pull request.

Please open an issue first to discuss larger changes, and keep the project dependency-free unless there is a strong reason. To report a security problem, contact the developer directly instead of opening a public issue.

---

## Developer

<table>
  <tr>
    <td align="center">
      <a href="https://github.com/rafiul254">
        <img src="https://github.com/rafiul254.png" width="100" alt="Rafi"><br>
        <b>Rafiul Islam</b>
      </a><br>
      Developer and maintainer
    </td>
    <td>
      B.Sc. student, IoT and Robotics Engineering<br>
      University of Frontier Technology, Bangladesh<br>
      GitHub: <a href="https://github.com/rafiul254">@rafiul254</a>
    </td>
  </tr>
</table>

---

## License

Released under the [MIT License](LICENSE). You are free to use, copy, modify and distribute this software, provided the copyright notice and license text are included.

Copyright (c) 2026 Rafiul Islam

---

<div align="center">

*Made for the University of Frontier Technology, Bangladesh.*
*Be kind. Stay curious. Stay anonymous.*

</div>
