# Orrery Home and Orrery Control

The SOL dashboard. The infrastructure is drawn as an orrery: **sol** (Proxmox) is the sun, the VMs (**mercury**,
**jupiter**) are planets, and the services running on a VM are its moons, each in its live state. Around it sit
the node, VM, DNS, service, container, monitor and alert panels.

One Go service (no third-party packages) and one page (`web/apps/control`), deployed twice:

| | **Orrery Home** — `home.sol.lan` | **Orrery Control** — `control.sol.lan` |
|---|---|---|
| Stack | `server/control/compose.home.yaml`, port 3012 | `server/control/compose.yaml`, port 3011 |
| `ORRERY_MODE` | `home` | `control` |
| Does | display only | the same views, plus actions (below) |
| Login | none | required (`CONTROL_PASSWORD_HASH`) |
| Credentials | read-only (Proxmox PVEAuditor) | Proxmox token that may power VMs |

Two deployments, so the page anyone on the LAN can open holds no key that can change anything, and the one
that can act is behind a login.

**Two designs.** Control keeps the dense instrument layout (every figure, every source, the buttons). Home is a
status board: one verdict line (ALL SYSTEMS NOMINAL / DEGRADED with what is down), the orrery, and the services
as links. Home also *sends* less (`public.go`): names, roles, links, up/down and overall load only. No IP
addresses or notes, VM memory, storage, container or image names, alert texts (only their count), DNS statistics
or source error details ever leave the server in home mode.

## Sources
| Source | Gives | Needs | Interval |
|---|---|---|---|
| `inventory.json` | VMs (planets) and services (moons): names, roles, URLs, groups | the file on jupiter | 1 min |
| HTTP probe of each service URL | reachable or not, latency, HTTP status | nothing | 30 s |
| ntfy | messages of the last 24 h on the configured topics | `NTFY_TOPICS` | 60 s |
| Proxmox VE `/cluster/resources` | node CPU, memory, storage, uptime, version; each VM's status, CPU, memory | API token | 15 s |
| Portainer | containers on jupiter: state, health, image, stack; stacks (control) | access token | 30 s |
| AdGuard Home `/control/stats` | DNS queries, blocked share, average time, top blocked domains, protection on/off | web UI login | 60 s |
| Uptime Kuma `/metrics` | every monitor: up / down / pending / maintenance, response time | API key | 30 s |
| windows_exporter on each PC in `machines` | CPU, GPU (NVIDIA), GPU memory, RAM, disks, network, uptime, IP, host, OS | the inventory entry | 15 s |

A source without its setting shows **OFF** and says what's missing; one that stops answering shows its last values
as **STALE** with their age, or **NO.SIGNAL**. Nothing is ever filled in with sample data.

## Actions (control only)
| Target | Actions | Through |
|---|---|---|
| VMs | start · shut down (clean) · reboot · stop (hard, like pulling the plug) | Proxmox |
| Containers | start · stop · restart | Portainer |
| Stacks deployed from Git | pull + redeploy (keeps the stack's environment variables and branch) | Portainer |
| PCs (`machines`) | wake · sleep · restart · shut down | Wake-on-LAN · SSH with a restricted key |

- Every action asks for confirmation. **Protected** targets (`CONTROL_PROTECTED`, by default jupiter, portainer,
  adguard, npm, orrery-control, orrery-home) and every hard stop need the target's name typed. The server checks
  this too, not only the page.
- Every action shows in the ACTIONS panel and is posted to ntfy (`NTFY_AUDIT_TOPIC`, default: the first of
  `NTFY_TOPICS`), with the address it came from.
- Targets must exist in the current data (a VM Proxmox reports, a container Portainer reports): nothing else can
  be addressed.

## PCs (machines)
Physical PCs that aren't Proxmox VMs (Earth, the main PC) join the planets with kind `pc`, in solar order. They are
read from windows_exporter. A PC that doesn't answer shows **ASLEEP / OFF**: that's normal, so it doesn't turn
the source or the Home verdict red.

- **CPU** is Δ`windows_cpu_processor_utility_total` / Δ`windows_cpu_processor_rtc_total` over all cores. That
  ratio is already a percentage (checked against Task Manager on Earth), so it's divided by 100. **GPU** is the
  NVIDIA adapter's 3D engine time per second. The first reading after a wake has no rates and shows `—`.
- **wake** sends a magic packet unicast to `ip:9` and `ip:7` (broadcast doesn't leave a container). The PC shows
  WAKING until it answers, for up to 2 minutes.
- **sleep · restart · shut down** run `ssh … <user@host> <op>` with the key `<name>_power` from
  `ORRERY_SSH_DIR` (default `/run/orrery-ssh`), `StrictHostKeyChecking=yes` against the `known_hosts` there. On
  the PC, the key is forced to a script that accepts only those words. Restart and shut down need the name typed.
- Home shows a PC's name, state, CPU %, GPU %, uptime and note only: no IP, MAC, disks, RAM or hostname.

Setup on Earth's side (exporter, firewall, power script, key) is in the `sol` repository, `nodes/earth/README.md`.
On jupiter: the key and `known_hosts` in `/opt/orrery-control/ssh/`, owned by uid 1000 (the container user).
Only Control mounts that folder.

## Inventory
`/opt/orrery/inventory.json` on jupiter, mounted read-only into both containers. Format: see
`inventory.example.json`, including a `machines` entry (metrics URL, IP, MAC, SSH target). Edits show up
within a minute, no restart. It stays out of the public repository
(`server/control/inventory.json` is git-ignored).

To make the first one from gethomepage: `orrery-control -import-homepage http://home.sol.lan > inventory.json`.
While the file doesn't exist and `HOMEPAGE_URL` is set, the service still reads gethomepage.

## Credentials
**Proxmox, for Home (read-only):** user `orrery@pve` with role **PVEAuditor** on `/`, token `control`,
*Privilege Separation* unticked → `PVE_TOKEN_ID=orrery@pve!control`.

**Proxmox, for Control (read + power only):**
1. Datacenter → Permissions → Roles → *Create*: `OrreryPower` with `VM.PowerMgmt` only.
2. Users → *Add*: `orrery-ctl`, realm *Proxmox VE authentication server* (`orrery-ctl@pve`).
3. Permissions → *Add* → *User Permission*: path `/`, user `orrery-ctl@pve`, role **PVEAuditor**; then path
   `/vms`, roles **PVEAuditor** *and* **OrreryPower**. A permission on `/vms` replaces the one inherited from `/`,
   so with OrreryPower alone there the token sees no VMs.
   (CLI: `pveum acl modify /vms --users orrery-ctl@pve --roles PVEAuditor,OrreryPower`.)
4. API Tokens → *Add*: user `orrery-ctl@pve`, token ID `control`, *Privilege Separation* unticked
   → `PVE_TOKEN_ID=orrery-ctl@pve!control`, secret in `PVE_TOKEN_SECRET`.

It can read everything and start, stop and reboot VMs; it can't create, edit or delete anything.

**Portainer:** My account → *Access tokens* → *Add access token*. Portainer CE has no read-only role, so any token
can do what its user can. Make one token per stack (Home, Control) so either can be revoked alone; Home only ever
sends GET requests.

**AdGuard Home:** no API tokens or read-only users; the API uses a login of its web UI (basic auth):
`ADGUARD_USER` / `ADGUARD_PASSWORD`. Only `/control/stats`, `/control/status` and `/control/stats/config` are read.

**Uptime Kuma:** Settings → *API Keys* → *Generate* → `KUMA_API_KEY`. An API key only opens `/metrics`.

**Control login:** pick a password (12 characters or more) and make its hash:
```bash
docker run --rm -it --entrypoint /app/orrery-control orrery-control:v1 -hash-password     # on jupiter
# or, from this repo: cd server/control && go run . -hash-password
```
Type the password and press Enter; put the printed `pbkdf2-sha256:…` line in `CONTROL_PASSWORD_HASH`. Only the
hash is stored. Control refuses to start without it.

## Switching over from gethomepage
1. Put `inventory.json` in `/opt/orrery/` on jupiter (`sudo mkdir -p /opt/orrery`, copy the file, readable by all).
2. **Home:** Portainer → *Add stack* → Repository, compose path `server/control/compose.home.yaml`, read-only
   credentials as stack variables. Check `http://192.168.1.41:3012`.
3. NPM: point `home.sol.lan` at `192.168.1.41:3012`. Stop the gethomepage stack (keep its config folder for a while).
4. **Control:** in the existing `orrery-control` stack, set `CONTROL_PASSWORD_HASH`, the Control Proxmox token
   (`PVE_TOKEN_ID` / `PVE_TOKEN_SECRET`), and its own Portainer token, then *Pull and redeploy*.
5. NPM: `control.sol.lan` → `192.168.1.41:3011` with **websockets support on** (the live stream needs it).

## Palette
`ORRERY_PALETTE` (`a`, `b` or `c`) sets the default for everyone. The **PAL A B C** switch in the page header
overrides it for that browser only; picking the server's palette again removes the override.

## Planets
VMs named after planets orbit in their real order (mercury inside jupiter); any other name goes outside them,
ordered by VM id.

## Endpoints
`GET /api/session` (mode, login state) · `GET /api/snapshot` · `GET /api/stream` (Server-Sent Events) · `GET /` the
page. Control adds `POST /api/login`, `POST /api/logout`, `POST /api/action`; there, everything but the page and
`/api/session` needs a session.

## Locally (development)
```bash
cp server/control/.env.example server/control/.env      # fill in; .env is git-ignored
cd web && npm run build:control
cd ../server/control && go build -o bin/orrery-control . && ./bin/orrery-control -ui ../../web/apps/control/dist
# → http://localhost:8080   (npm run dev -w @orrery/control proxies /api to it on :5173)
go test ./...
```

## Safety
- Sessions: random 256-bit token in an HttpOnly, SameSite=Strict cookie, 8 hours, kept in memory (a restart logs
  everyone out). Five wrong passwords lock the login for a minute.
- Every POST needs the `X-Orrery: 1` header and a matching `Origin`, so another website can't send one through
  your browser.
- The `.sol.lan` sites are plain HTTP: the Control password crosses the LAN unencrypted. Fine at home; HTTPS
  through NPM would close that.
- The page server only serves the built page: paths with a `.` segment (`.env`, `.git`) are refused, folders are
  never listed, and the service won't start if `-ui` has no `index.html` or contains a `.env`.
- `.env` is git-ignored and excluded from the Docker build context (`.dockerignore`).
- Home has no login, like gethomepage: anyone on the LAN who can reach it can read it.
