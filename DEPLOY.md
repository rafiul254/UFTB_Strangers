# Deploying UFTB_strangers

This is a Node.js server with in-memory state, so it needs an always-on host and exactly ONE instance.
GitHub Pages / Netlify / Vercel static hosting will NOT work.

## Render (free, no credit card)
1. Push this folder to a GitHub repo (the `.gitignore` already excludes `.env` and `node_modules`).
2. render.com -> New -> Blueprint (reads `render.yaml`) or New -> Web Service -> connect the repo.
   Runtime Node, build command empty/`echo ok`, start command `npm start`, health check `/health`, plan Free.
3. Open Environment and copy the generated `ADMIN_TOKEN`; keep it secret. It unlocks `/admin`.
4. Keep it awake: free services sleep after 15 minutes without traffic (about 1 minute to wake, and all chats are lost when it sleeps or restarts). Add a free monitor (UptimeRobot or cron-job.org) that requests `https://YOUR-APP.onrender.com/health` every 5-10 minutes.
5. Test with two phones on different networks before sharing the link.

## Environment variables
| Variable | Default | Purpose |
|---|---|---|
| PORT | set by host | |
| JOIN_LIMIT | 60 | joins per minute per IP; raise (e.g. 600) because campus Wi-Fi shares IPs |
| MAX_PEOPLE | 5000 | hard cap on concurrent sessions |
| DEPARTMENTS | (off) | comma list, e.g. `IRE,CSE,ICT`; enables the optional department preference |
| ADMIN_TOKEN | (off) | enables `/admin` moderation page |
| HASH_SECRET | random | REQUIRED for verification/bans to survive restarts |
| REQUIRE_VERIFICATION | false | require a university-email code before chatting |
| EMAIL_DOMAINS | uftb.ac.bd | allowed email domains (subdomains allowed) |
| EMAIL_MODE | console | `console` only prints codes in logs (testing); `brevo` sends real email |
| BREVO_API_KEY, EMAIL_FROM, EMAIL_FROM_NAME | | Brevo transactional email; EMAIL_FROM must be a verified sender |

## Verification (optional but recommended)
Confirm first that UFTB students actually have working university email addresses. Then create a free Brevo account,
verify a sender address, create an API key, set the variables above and `REQUIRE_VERIFICATION=true`.
Verified identity = hash of the email; it is never shown to other students. Bans then apply to the email, not to the browser.
Student IDs are plain chat text and are never verified. Note: verification proves "a UFTB mailbox", not which student ID belongs to it. IDs exchanged in chat are still self-reported.

## Before inviting everyone
Get university permission, set a moderator rota for `/admin`, write a short privacy note (reports share the last 12 messages with moderators; nothing else is stored), and pilot with 20-30 students first.
All state (queue, bans, reports) is in memory and resets on restart. To go beyond one instance or keep bans permanently, move state to Redis/Postgres.

## After you publish
- Open the site on a phone: the browser should offer to install it, and sharing a link on Facebook should show the preview image.
- If the domain is not `uftb-strangers.onrender.com`, edit `og:url` and `og:image` in `public/index.html`.
