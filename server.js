// The Arena — zero-dependency Node server (Node >= 18, standard library only).
// State persists to data/state.json (gitignored). Seed challenges live in data/seed.json.
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const STATE_PATH = path.join(ROOT, 'data', 'state.json');
const SEED = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'seed.json'), 'utf8'));

function freshState() {
  return {
    seasonName: 'Season 1',
    championName: '',
    championNote: '',
    members: [],        // {id, name}
    challenges: SEED.challenges.map(c => ({ ...c, clearedBy: [] })),
    completions: [],    // {id, memberId, challengeKey, points, at}
    activity: []        // {text, at}
  };
}
let state;
try { state = JSON.parse(fs.readFileSync(STATE_PATH, 'utf8')); }
catch { state = freshState(); save(); }
function save() { fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true }); fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2)); }
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const clean = (s, n = 120) => String(s ?? '').trim().slice(0, n);

function publicState() {
  const points = {};
  for (const c of state.completions) points[c.memberId] = (points[c.memberId] || 0) + c.points;
  return {
    seasonName: state.seasonName, championName: state.championName, championNote: state.championNote,
    members: state.members.map(m => ({ ...m, points: points[m.id] || 0 })).sort((a, b) => b.points - a.points),
    challenges: state.challenges, activity: state.activity.slice(-30).reverse()
  };
}

const actions = {
  addMember({ name }) {
    name = clean(name, 40); if (!name) throw 'Name required';
    if (state.members.some(m => m.name.toLowerCase() === name.toLowerCase())) throw 'That handle is already on the board';
    const m = { id: uid(), name }; state.members.push(m);
    state.activity.push({ text: `${name} entered the Arena`, at: Date.now() }); return m;
  },
  removeMember({ memberId }) {
    const m = state.members.find(x => x.id === memberId); if (!m) throw 'Member not found';
    state.members = state.members.filter(x => x.id !== memberId);
    state.completions = state.completions.filter(c => c.memberId !== memberId);
    for (const ch of state.challenges) ch.clearedBy = ch.clearedBy.filter(id => id !== memberId);
    return { ok: true };
  },
  completeChallenge({ memberId, challengeKey, flag }) {
    const m = state.members.find(x => x.id === memberId); if (!m) throw 'Pick a member first';
    const ch = state.challenges.find(x => x.key === challengeKey); if (!ch) throw 'Challenge not found';
    if (ch.clearedBy.includes(memberId)) throw 'Already cleared by this member';
    // Honor system: format check only. The flag text is never stored or logged.
    if (ch.requiresFlag && !/^FLAG\{[^}]+\}$/.test(clean(flag, 200))) throw 'Flag must look like FLAG{...}';
    ch.clearedBy.push(memberId);
    state.completions.push({ id: uid(), memberId, challengeKey, points: ch.points, at: Date.now() });
    state.activity.push({ text: `${m.name} cleared "${ch.title}" (+${ch.points} pts)`, at: Date.now() });
    return { ok: true, points: ch.points };
  },
  addChallenge({ title, briefing, difficulty, points, category, where, requiresFlag }) {
    title = clean(title, 80); if (!title) throw 'Title required';
    const ch = { key: 'custom-' + uid(), title, briefing: clean(briefing, 2000), difficulty: clean(difficulty, 20) || 'Medium',
      points: Math.max(10, Math.min(1000, parseInt(points, 10) || 100)), category: clean(category, 40) || 'Custom',
      where: clean(where, 80) || 'Anywhere legal', requiresFlag: !!requiresFlag, custom: true, clearedBy: [] };
    state.challenges.push(ch); return ch;
  },
  deleteChallenge({ challengeKey }) {
    const ch = state.challenges.find(x => x.key === challengeKey); if (!ch) throw 'Challenge not found';
    if (!ch.custom) throw 'Season challenges cannot be deleted';
    state.challenges = state.challenges.filter(x => x.key !== challengeKey);
    state.completions = state.completions.filter(c => c.challengeKey !== challengeKey);
    return { ok: true };
  },
  updateSettings({ seasonName, championName, championNote }) {
    if (seasonName !== undefined) state.seasonName = clean(seasonName, 60) || state.seasonName;
    if (championName !== undefined) state.championName = clean(championName, 40);
    if (championNote !== undefined) state.championNote = clean(championNote, 200);
    return { ok: true };
  },
  resetSeason() {
    state.completions = []; state.activity = [];
    for (const ch of state.challenges) ch.clearedBy = [];
    state.activity.push({ text: 'Season reset — points wiped, crown still up for grabs', at: Date.now() });
    return { ok: true };
  }
};

const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/state') {
    res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(publicState()));
  }
  if (url.pathname.startsWith('/api/') && req.method === 'POST') {
    let body = ''; req.on('data', d => { body += d; if (body.length > 1e6) req.destroy(); });
    req.on('end', () => {
      try {
        const name = url.pathname.slice(5);
        if (!actions[name]) throw 'Unknown action';
        const result = actions[name](JSON.parse(body || '{}')); save();
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, result, state: publicState() }));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: String(e && e.message || e) }));
      }
    });
    return;
  }
  const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  const full = path.join(ROOT, 'public', file);
  if (!full.startsWith(path.join(ROOT, 'public')) || !fs.existsSync(full)) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'text/plain' });
  fs.createReadStream(full).pipe(res);
});
server.listen(PORT, () => console.log(`The Arena running at http://localhost:${PORT}`));
