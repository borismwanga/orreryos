# Orrery Control

The SOL dashboard. The infrastructure is drawn as an orrery: **sol** (Proxmox) is the sun, the VMs (**jupiter**,
**mercury**) are planets, and the services running on a VM are its moons, each in its live state. Around it sit
the node, VM, service, container and alert panels.

Two parts: this Go service (no third-party packages) and the page in `web/apps/control`. The service collects in
the background, keeps every credential server-side, and pushes snapshots to the page over Server-Sent Events.
**All access to your services is read-only (HTTP GET).**

## Sources
| Source | Gives | Needs | Interval |
|---|---|---|---|
| gethomepage `/api/services` | inventory: VMs, moons, roles, URLs (the list you already maintain on home.sol.lan) | `HOMEPAGE_URL` | 5 min |
| HTTP probe of each service URL | reachable or not, latency, HTTP status | nothing | 30 s |
| ntfy | messages of the last 24 h on the configured topics | `NTFY_TOPICS` | 60 s |
| Proxmox VE `/cluster/resources` | node CPU, memory, storage, uptime, version; each VM's status, CPU, memory | read-only API token | 15 s |
| Portainer | containers on jupiter: state, health, image | access token | 30 s |
| AdGuard Home `/control/stats` | DNS queries, blocked share, average time, top blocked domains, protection on/off | web UI login | 60 s |
| Uptime Kuma `/metrics` | every monitor: up / down / pending / maintenance, response time | API key | 30 s |

A source without its setting shows **OFF** and says what's missing; one that stops answering shows its last values
as **STALE** with their age, or **NO.SIGNAL**. Nothing is ever filled in with sample data.

## Tokens
**Proxmox (read-only, recommended setup):**
1. Datacenter → Permissions → Users → *Add*: user `orrery`, realm *Proxmox VE authentication server* (`orrery@pve`). No password needed.
2. Datacenter → Permissions → *Add* → *User Permission*: path `/`, user `orrery@pve`, role **PVEAuditor**.
3. Datacenter → Permissions → API Tokens → *Add*: user `orrery@pve`, token ID `control`, untick *Privilege Separation*.
   Copy the secret (shown once) into `PVE_TOKEN_SECRET`. `PVE_TOKEN_ID` is `orrery@pve!control`.

PVEAuditor can read everything and change nothing.

**Portainer:** My account → *Access tokens* → *Add access token* → copy into `PORTAINER_API_KEY`. Portainer CE has
no read-only role, so the token can do whatever its user can; Orrery Control only ever sends GET requests, and the
token never leaves the server. If you'd rather limit it, create a dedicated user with access to the jupiter
environment only and make the token there.

**AdGuard Home:** AdGuard has no API tokens or read-only users; the API uses a login of its web UI (basic auth).
Put it in `ADGUARD_USER` / `ADGUARD_PASSWORD`. Orrery Control only reads `/control/stats`, `/control/status` and
`/control/stats/config`.

**Uptime Kuma:** Settings → *API Keys* → *Generate* → copy into `KUMA_API_KEY`. In Uptime Kuma an API key only
opens the `/metrics` endpoint, so it can't change anything.

## Run
**On SOL (Portainer stack):** Stacks → *Add stack* → *Repository*: `https://github.com/borismwanga/orreryos`,
compose path `server/control/compose.yaml`. Put the tokens under the stack's **Environment variables**
(`PVE_TOKEN_SECRET`, `PORTAINER_API_KEY`, optionally `ORRERY_PALETTE`). Then in Nginx Proxy Manager a proxy host
`control.sol.lan` → `192.168.1.41:3011`, with **websockets/streaming support on** (Server-Sent Events). The
container resolves `*.sol.lan` through AdGuard (`dns: 192.168.1.41` in `compose.yaml`); jupiter's own
resolver is the router, which doesn't know those names.

**Locally (development):**
```bash
cp server/control/.env.example server/control/.env      # fill in tokens; .env is git-ignored
cd web && npm run build:control
cd ../server/control && go build -o bin/orrery-control . && ./bin/orrery-control -ui ../../web/apps/control/dist
# → http://localhost:8080   (npm run dev -w @orrery/control proxies /api to it on :5173)
```

## Palette
`ORRERY_PALETTE` (`a`, `b` or `c`, a stack environment variable) sets the default for everyone; change it in
Portainer and redeploy. The **PAL A B C** switch in the page header overrides it for that browser only (kept in
its local storage); picking the server's palette again removes the override.

## Planets
VMs named after planets orbit in their real order (mercury inside jupiter); any other name goes outside them,
ordered by VM id.

## Endpoints
`GET /api/snapshot` (JSON) · `GET /api/stream` (Server-Sent Events, a snapshot after every change) · `GET /` the page.

## Safety
- The page server only serves the built page: paths with a `.` segment (`.env`, `.git`) are refused, folders are
  never listed, and the service won't start if `-ui` has no `index.html` or contains a `.env`.
- `.env` is git-ignored and excluded from the Docker build context (`.dockerignore`).
- The dashboard itself has no login, like gethomepage: anyone on the LAN who can reach port 3011 can read it.
  Put it behind NPM access lists if that matters.
