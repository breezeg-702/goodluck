# 🏟️ The Arena

A friendly builder/hacker competition board for a friend group that keeps trying to out-do each other. One person did a stunt; the Arena owner built the league.

Leaderboard, a season of legal challenges, a toolkit shelf, an activity feed, and a defending-champion crown — all in one small web app.

## Stack

- **Node.js (>= 18), standard library only.** No dependencies, no build step, no database server.
- Frontend: plain HTML/CSS/JavaScript in `public/`.
- State: JSON file at `data/state.json` (created on first run, gitignored — your group's scores never get committed).
- Seed challenges: `data/seed.json`.

> This repo is a faithful standalone recreation of the original Arena Space (leaderboard, 9 Season 1 challenges, claim flow, toolkit, rules), packaged so it can run anywhere Node runs.

## Run it

```bash
git clone <your-repo-url>
cd the-arena
npm start
# open http://localhost:3000
```

Set a different port with `PORT=8080 npm start`.

## Deploy it

Any host that runs Node works (a VPS, Render, Railway, Fly.io, a home server, etc.):

1. Push this repo to GitHub.
2. Point the host at the repo, start command `npm start`.
3. Make sure `data/` is on persistent storage if you want scores to survive restarts/redeploys. On hosts with ephemeral filesystems, attach a volume and keep `data/state.json` on it, or accept that the season resets on redeploy.

There are no API keys or secrets to configure. `.env` files are gitignored just in case you add any later — never commit real credentials.

## Features

- **Defending Champion** — editable name + note. Crown whoever's holding it until somebody takes it.
- **Leaderboard** — members add themselves by name/handle; points and rank update live and persist.
- **Season 1 challenge board (9 challenges)**
  - Break-In Lab Levels 1–5: Recon, Weak Login, Wrong Pocket (IDOR), Echo Chamber (injection-style), Rat in the Phone (RAT-spotting/cleanup) — flag claims
  - Crack Your Own Hash (your own password/hash only)
  - OSINT Hunt · Public Target (fictional/public targets, sourced facts)
  - Spot the Phish (playable 5-round quiz in the app, 4/5 to clear)
  - Lock Down Your Own House (secure-your-own-smart-home checklist race)
- **Claim flow** — pick a member, enter the flag where required. Flag checks are format-only (`FLAG{...}`) on the honor system; **flag text is never stored or logged.** One clear per person per challenge.
- **Activity feed** of joins and clears.
- **Toolkit cards** — DeepTrace, Break-In Lab, John the Ripper iPhone, malware scanner, Kali Setup Checklist.
- **Add-challenge form** — drop new challenges anytime (legal targets only).
- **Reset season** — wipes points/activity, keeps members, challenges, and the champion.

## House Rules

- **Legal targets only.** Labs, fictional targets, your own stuff, or systems you have explicit permission to test.
- **Permission first.** No attacking real people, accounts, homes, or businesses without the owner's clear go-ahead.
- Never post passwords, private data, or flags — checkmarks and crack times only.
- What happens in the lab stays in the lab.

## Project layout

```
the-arena/
├── server.js          # zero-dependency Node server + JSON API
├── package.json
├── data/
│   ├── seed.json      # Season 1 challenges
│   └── state.json     # created at runtime (gitignored)
└── public/
    ├── index.html
    ├── style.css
    └── app.js         # UI + Spot the Phish quiz
```

## API (for tinkerers)

- `GET /api/state` — season, champion, leaderboard, challenges, activity
- `POST /api/addMember` `{name}`
- `POST /api/completeChallenge` `{memberId, challengeKey, flag?}`
- `POST /api/addChallenge` `{title, briefing, difficulty, points, category, where, requiresFlag}`
- `POST /api/deleteChallenge` `{challengeKey}` (custom challenges only)
- `POST /api/updateSettings` `{seasonName?, championName?, championNote?}`
- `POST /api/resetSeason` `{}`
- `POST /api/removeMember` `{memberId}`

Note: there is intentionally no login system — this is built for a trusted friend group. Don't expose the admin actions (reset, delete, crown) to the open internet without putting it behind your own auth/reverse proxy.

## License

MIT
