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

UFTB_strangers pairs two students at random for a text conversation. Neither side sees a name, address, profile or social account. If both students agree, they can exchange only their university student ID, which is the sole way to find each other in real life.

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
- Interest and department preferences relax after about 25 seconds, so nobody waits forever.
- Text-only chat in any language, with a Bangla / English interface toggle.
- Skip, block and report controls.
- Question of the day, random icebreakers and a dice button.
- Live online counter.

**Safety and anonymity**
- Server-side filter for requests or disclosures of names, addresses, social handles, links and phone numbers. A violation ends the chat for both people immediately and shows a warning popup.
- Student IDs cannot be typed into chat. They can only be shared through a **mutual-consent exchange**: neither ID is revealed until both students agree and submit their own.
- Optional university-email verification (6-digit code). Only a hash of the email is stored.
- Per-session message rate limit, per-IP join limit, request size cap and a session cap.
- Strict static file allowlist, Content-Security-Policy and other security headers. Message text is rendered with `textContent`, never as HTML.

**Moderation**
- Password-protected dashboard at `/admin` with live statistics, recent reports (including the last 12 messages of the reported chat), and ban / unban actions.

**Design**
- UFTB crest and a navy and green theme that follows the university's visual identity. Responsive for phones and desktops.

---

## How it works

### Architecture

```mermaid
flowchart LR
    A["Student A browser"]
    B["Student B browser"]
    M["Moderator dashboard (/admin)"]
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
    A->>S: Send message
    S->>S: Run safety filter
    alt Message is clean
        S-->>B: Deliver message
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
    L -- Yes --> I{"Looks like a student ID?"}
    I -- Yes --> E["Redirect to mutual ID exchange"]
    I -- No --> P{"Name, address, social or contact pattern?"}
    P -- Yes --> K["Close chat for both users"]
    P -- No --> R{"Within rate limit?"}
    R -- No --> X2["Ask user to slow down"]
    R -- Yes --> D["Deliver to partner"]
```

### Mutual student ID exchange

```mermaid
sequenceDiagram
    participant A as Student A
    participant S as Server
    participant B as Student B

    A->>S: Request exchange (A's ID kept hidden)
    S-->>B: Incoming request
    alt B agrees
        B->>S: Accept and submit B's ID
        S-->>A: Reveal B's ID
        S-->>B: Reveal A's ID
    else B declines
        B->>S: Decline
        S-->>A: Declined, nothing revealed
    end
```

---

## How anonymity works

| Allowed | Not allowed |
| --- | --- |
| Normal conversation on any topic | Asking for or sharing a real name |
| Sharing a student ID through the in-chat mutual exchange | Asking for or sharing an address or location |
| Choosing interests and an optional department preference | Sharing social media handles, links, emails or phone numbers |

A student who wants to find the other person later must search using the exchanged student ID.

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
├── server.js        # HTTP server, matching, filters, verification, admin API
├── index.html       # Main application page
├── app.js           # Client logic (chat, ID exchange, verification, icebreakers)
├── styles.css       # UFTB-themed styles
├── admin.html       # Moderation dashboard page
├── admin.js         # Moderation dashboard logic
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
| `STUDENT_ID_REGEX` | loose rule | Exact UFTB student ID format, for example `^\d{7}$`. |
| `DEPARTMENTS` | off | Comma-separated list, for example `IRE,CSE,ICT`. Enables the optional department preference. |
| `ADMIN_TOKEN` | off | Enables the `/admin` dashboard. Use a long random value. |
| `HASH_SECRET` | random | Required in production so verification tokens and bans survive restarts. |
| `REQUIRE_VERIFICATION` | `false` | Require a university-email code before chatting. |
| `EMAIL_DOMAINS` | `uftb.ac.bd` | Allowed email domains (subdomains are accepted). |
| `EMAIL_MODE` | `console` | `console` prints codes to the log (testing only); `brevo` sends real emails. |
| `BREVO_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME` | none | Brevo credentials. `EMAIL_FROM` must be a verified sender. |

Never commit secrets to the repository. Set them in your hosting provider's dashboard.

---

## Deployment

This is a server application, so static hosts such as GitHub Pages will not work. It needs an always-on Node.js host running **a single instance**.

The repository includes a `render.yaml` blueprint and a `Dockerfile`. See [DEPLOY.md](DEPLOY.md) for the full step-by-step guide, including keeping a free Render service awake and enabling email verification.

Health check endpoint: `GET /health`

---

## Moderation

1. Set `ADMIN_TOKEN` in the environment.
2. Open `https://<your-domain>/admin` and sign in with the token.
3. Review reports, check the message snapshot, and ban repeat offenders.

Bans apply to the verified email when verification is on. Without verification they apply to a browser identifier and are easy to bypass, so enable verification before a wide launch.

---

## Privacy and data handling

- Chat messages are held in server memory only and are deleted when a room ends. They are never written to disk.
- When a user **reports** a chat, the last 12 messages are kept in memory for moderators. The report dialog tells users this.
- Verification emails are stored only as a keyed hash. They are never shown to other students.
- Exchanged student IDs are visible only to the two participants and only after both consent.
- Reports, bans, queues and presence data reset when the server restarts.

The code is open source, so the safety filter rules are public. Security does not depend on keeping them secret: filtering runs on the server, and verification, rate limits and moderation back it up.

---

## Known limitations

- **No text filter can catch everything.** Misspellings, code words and indirect hints can bypass it, and some harmless text may be flagged. Keep Report and Block easy to reach.
- **Student IDs are self-reported.** Email verification proves access to a UFTB mailbox, not ownership of a particular ID.
- **Single instance only.** Queues, rooms and bans live in process memory, so running several replicas would split users into separate groups.
- **Free hosting sleeps.** Active chats are lost when a free instance restarts or spins down.
- **Polling, not WebSockets.** It is simple and reliable at pilot scale but uses more requests than a socket-based design.

Obtain university authorization and define a moderation and privacy policy before announcing the service campus-wide.

---

## Roadmap

- [ ] Persistent bans and reports (Redis or PostgreSQL)
- [ ] WebSocket transport and multi-instance support
- [ ] Verified link between email and student ID with university cooperation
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
        <b>Rafi</b>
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