# Live HQ: 3D Headquarters

An interactive isometric 3D headquarters for your AI agents. Neon rooms surround a
central open office, and every agent, task and event shown comes live from the FastAPI
backend over a WebSocket.

![Building overview](docs/hq-overview.png)
![Inside the War Room](docs/hq-room.png)

```
backend/    FastAPI + SQLAlchemy (SQLite by default)
  app/hq/   models, layout seed, REST + WebSocket router, offline watchdog
  hq_client.py   stdlib client real agents use to report in
frontend/   Vite + React + TypeScript
  src/hq3d/      self-contained 3D module: <LiveHQ3D />
```

## Run it

```bash
cd backend && pip install -r requirements.txt && uvicorn app.main:app --reload --port 8000
```

```bash
cd frontend && npm install && npm run dev
```

Open http://localhost:5173. Vite proxies `/api` (and the `/api/hq/ws` socket) to port 8000.
Set `HQ_BACKEND` to point the dev proxy at another host.

## Deploy (Render)

The repo ships a `Dockerfile` (builds the frontend, serves it from FastAPI on one port)
and a `render.yaml` Blueprint.

1. Sign in at https://dashboard.render.com with GitHub.
2. **New +** → **Blueprint** → pick this repository → **Apply**.
3. When the build finishes, open the `https://live-hq-….onrender.com` URL.

On the free plan the service sleeps after ~15 min idle (first visit takes up to a minute).

### Permanent data (free): Neon Postgres

Render's free plan has no persistent disk, so the default SQLite database resets on every
restart. To keep agents, tasks, events and channels:

1. Create a free project at https://neon.tech and copy its **connection string**
   (`postgresql://user:password@….neon.tech/neondb?sslmode=require`).
2. In Render: **live-hq → Environment → Add Environment Variable**:
   `HQ_DATABASE_URL` = that connection string. Save; the service restarts.

Tables and the building layout are created automatically on first start. `DATABASE_URL`
works too, and `postgres://` / `postgresql://` URLs are accepted as-is.

## YouTube channel wall

Add your channels in the YouTube Studio's side panel by pasting a channel link or @handle.
When you enter the studio, they appear on its back wall. For live subscriber, view and video
counts plus the latest uploads, set `YOUTUBE_API_KEY` on the server (Render: service →
**Environment** → add variable). Get a key from Google Cloud Console: enable **YouTube Data
API v3**, then **Credentials → Create API key**. Stats refresh every `YOUTUBE_REFRESH_MIN`
minutes (default 30). Without a key, channels are listed by name only.

### Content queue & publishing scheduler (YouTube Publisher room)

Production runs upload each video to YouTube as a **private draft** and register it with
`POST /api/hq/content` (facts + sources, sport, athletes, preview). The owner approves or
rejects in the Publisher room; approval sets YouTube's own `publishAt`, so YouTube
publishes on time even while the free server sleeps. Each channel has candidate posting
times; in **test** mode the scheduler rotates them across days, snapshots views 24h/72h
after publishing and shows the best time. Rules for The Sports Game are enforced on every
draft: top 15 sports only, max 2 videos per athlete per calendar month.

### Video production (`production/`)

Free, self-generated quiz Shorts: a three.js stadium scene rendered frame by frame in headless
Chromium, piped into FFmpeg, with a soundtrack synthesized by `audio.py` (no samples, stock or
photos). Facts in each spec must be confirmed by two sources before rendering.

```bash
cd production && npm install
node render.mjs --spec specs/test-football-worldcup.json --out out/short.mp4 --stills out/stills
python3 publish_draft.py --spec specs/test-football-worldcup.json --video out/short.mp4 \
  --preview out/stills/preview.txt --channel @thesportsgame-0 --title "Guess the ..."
```

`publish_draft.py` checks the channel rules, uploads the video to YouTube as **private**, and
adds it to the HQ Content Queue for approval. Stills (4K, text-free) are written for stock use.

### TikTok accounts (TikTok Posting room)

Unlock the TikTok panel and add accounts by @handle; they appear on the **MY TIKTOKS** wall in
TikTok Posting. For live followers, likes, video counts and latest videos, create a free app at
https://developers.tiktok.com (add **Login Kit**, scopes `user.info.basic`, `user.info.profile`,
`user.info.stats`, `video.list`; redirect URI `https://<your-site>/api/hq/tiktok/oauth/callback`).
In **Sandbox** mode no review is needed: add your accounts as target users. Then set
`TIKTOK_CLIENT_KEY` and `TIKTOK_CLIENT_SECRET` on the server and press **Connect TikTok account**
once per account.

### Memory Vault

The Memory Vault room (behind the War Room) holds the HQ's long-term memory. The **Memory
Keeper** agent (any agent named exactly `Memory Keeper`) signs what is saved. Saved
automatically: meetings, notes and decisions (events of kind `meeting`, `note`, `decision`,
`memory`), agents joining/leaving, and completed tasks with their result. On first start it
backfills anything important that happened before. Add your own in the room's panel
("Remember something"), or from an agent: `POST /api/hq/memories {"content": "...", "tags": []}`.

With `HQ_ADMIN_PASSWORD` set the vault is private: unlock in the panel, or send the
`X-HQ-Password` header from agents. Without it, anyone with the link can read it.

### Private YouTube stats ("Connect YouTube account")

The owner can sign in with Google so the studio shows private 28-day analytics (views,
watch hours, average view duration, subscribers gained/lost, revenue if monetised, top
videos). Private data is only sent to browsers unlocked with the HQ password.

Render → Environment variables:

| Key | Value |
|---|---|
| `HQ_ADMIN_PASSWORD` | a password you choose (unlocks private stats) |
| `GOOGLE_CLIENT_ID` | OAuth client ID (`….apps.googleusercontent.com`) |
| `GOOGLE_CLIENT_SECRET` | OAuth client secret (`GOCSPX-…`) |

Google Cloud setup: enable **YouTube Data API v3** and **YouTube Analytics API**; configure
the OAuth consent screen (External; publish it, or add yourself as a test user; in
"Testing" mode Google expires sign-ins after 7 days); create an OAuth client of type
**Web application** with the authorised redirect URI
`https://<your-site>/api/hq/youtube/oauth/callback`. Then in the studio: unlock → **Connect
YouTube account**. Sign-in tokens are stored encrypted (key derived from the client
secret; rotating the secret means reconnecting).

## The building

| Room | Neon | Purpose |
|---|---|---|
| DNA Lab | green | engineering agent capabilities |
| War Room | red | strategy and command |
| Brain Room | cyan | shared memory and reasoning |
| Temporal Room | orange | scheduling and forecasting |
| Dream Chamber | purple | creative ideation |
| Breeding Arena | pink | evaluating agent variants |
| Open Office | cyan/blue | day-to-day operations (centre) |
| Vault | violet | secure storage |
| YouTube Studio | YouTube red/white | filming set, editing bays, podcast table (front of the building) |
| YouTube Creation | orange/gold | ideas, scripts, storyboards, thumbnail design |
| YouTube Publisher | red/white | uploads, SEO, scheduling, analytics |
| 3D Animation Studio | indigo/pink | mocap stage, character turntable, render farm (Story Me Bro) |
| Discord | blurple/green | community server: channels, events, announcements, moderation |
| TikTok Studio | TikTok cyan/pink | dance floor, vertical phone rig (lower level) |
| TikTok Posting | pink/cyan | phone wall, captions and post scheduling (lower level) |
| TikTok Games | violet/cyan | gaming rigs, arcade cabinets, big TV (lower level) |

Rooms can sit on different floor levels (`Room.y`). Each lower level gets its own platform
and a grand staircase from the level above; agents and Walk mode follow the stairs.

The layout (room footprints, doors, workstations and decor) is persisted in the database
and seeded once from `backend/app/hq/seed.py`. The frontend renders whatever the backend
stores. Edit the seed (or the rows) to rearrange the building.

**Controls:** drag to rotate, right-drag to pan, scroll to zoom. Click a room to select it;
double-click it or press *Enter room* to fly in. *Building overview* or `Esc` returns to the
full view. Click an agent to inspect it or move it to another room. Walls facing the camera
cut away automatically to glass partitions, so the interior stays visible from any angle.

## Connecting real agents

Nothing is faked: the HQ starts empty and only shows what agents report. From an agent process:

```python
from hq_client import HQClient

hq = HQClient("http://localhost:8000")
hq.register("Nova", role="Research analyst", room="open-office")
task = hq.start_task("Market research: AI tutoring")   # Nova sits down and starts working
hq.progress(task, 60)
hq.move("brain-room")                                  # walks through the corridors
hq.complete(task)                                      # back to idle
hq.heartbeat()                                         # periodically
```

Set `HQ_AGENT_TIMEOUT_S=300` to mark agents offline when they stop heartbeating.

### API (`/api/hq`)

| Method | Path | |
|---|---|---|
| GET | `/snapshot` | rooms, agents, open + recent activities, events |
| GET | `/rooms`, `/rooms/{slug}` | layout + live stats (agents, tasks, events) |
| POST/PATCH/DELETE | `/agents`, `/agents/{id}` | register, update status, remove |
| POST | `/agents/{id}/move` | `{room_slug, workstation_id?}` takes a free seat or a standing spot |
| POST | `/agents/{id}/heartbeat` | |
| GET/POST/PATCH | `/activities`, `/activities/{id}` | tasks: `queued, active, completed, failed` + progress |
| GET/POST | `/events` | room event log |
| WS | `/ws` | `snapshot` on connect, then `agent.upsert`, `agent.delete`, `activity.upsert`, `event.new` |

### Persistent models

`Room`, `RoomAsset`, `Workstation`, `Agent`, `AgentPosition`, `RoomActivity` and `RoomEvent`
are in `backend/app/hq/models.py`. Set `HQ_DATABASE_URL` for Postgres or similar (default:
`backend/data/hq.db`).

## Embedding in an existing dashboard

`src/hq3d` has no dependency on the rest of the app:

```tsx
import { LiveHQ3D } from './hq3d';
<div style={{ height: '100vh' }}><LiveHQ3D /></div>
```

Override endpoints with `VITE_HQ_API` / `VITE_HQ_WS` if the backend lives elsewhere.

## Performance notes

- Geometries and materials are shared module-wide and neon is unlit; bloom picks it up
  with a threshold of 1, so only intended surfaces glow.
- No shadow maps. Each room has one distance-limited point light whose intensity follows live room activity.
- `PerformanceMonitor` lowers the pixel ratio on slow GPUs and drops post-processing as a last resort.
- Agent motion and animation run in `useFrame` refs (no React re-renders per frame).

## Tests

```bash
cd backend && pytest
```

```bash
cd frontend && npm run build
```
