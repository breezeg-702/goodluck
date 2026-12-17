let S = null;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

async function api(name, body) {
  const r = await fetch('/api/' + name, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body || {}) });
  const j = await r.json();
  if (!j.ok) { alert(j.error); return null; }
  S = j.state; render(); return j.result;
}
async function load() { S = await (await fetch('/api/state')).json(); render(); }

function render() {
  $('season').textContent = S.seasonName + ' · legal targets only · permission first';
  $('championName').textContent = S.championName || 'Crown is open';
  $('championNote').textContent = S.championNote || '';
  $('board').innerHTML = S.members.length
    ? S.members.map((m,i)=>`<div class="rank"><span>#${i+1} ${esc(m.name)}</span><b>${m.points} pts</b></div>`).join('')
    : '<p class="dim">No competitors yet — your name here. Be the first on the board.</p>';
  const memberOptions = S.members.map(m=>`<option value="${m.id}">${esc(m.name)}</option>`).join('');
  $('challenges').innerHTML = S.challenges.map(ch => `
    <div class="ch"><b>${esc(ch.title)}</b>
      <div><span class="tag">${esc(ch.category)}</span><span class="tag">${esc(ch.difficulty)}</span>
      <span class="tag">${ch.points} pts</span><span class="tag">${esc(ch.where)}</span></div>
      <p>${esc(ch.briefing)}</p>
      <p class="dim">Cleared by ${ch.clearedBy.length} competitor(s)</p>
      <div class="row"><select id="m-${ch.key}">${memberOptions || '<option value="">Add a member first</option>'}</select>
      ${ch.requiresFlag ? `<input id="f-${ch.key}" placeholder="FLAG{...}">` : ''}
      <button onclick="claim('${ch.key}')">Claim</button></div>
      ${ch.custom ? `<button class="danger" onclick="delChallenge('${ch.key}')">Delete challenge</button>` : ''}
    </div>`).join('');
  $('activity').innerHTML = S.activity.length
    ? S.activity.map(a=>`<p>• ${esc(a.text)} <span class="dim">${new Date(a.at).toLocaleString()}</span></p>`).join('')
    : '<p class="dim">Nothing yet. First clear makes history.</p>';
  renderPhish();
}

async function addMember(){ if(await api('addMember',{name:$('memberInput').value})) $('memberInput').value=''; }
async function crown(){ await api('updateSettings',{championName:$('champInput').value,championNote:$('champNoteInput').value}); }
async function claim(key){
  const flagEl = $('f-'+key);
  await api('completeChallenge',{memberId:$('m-'+key).value,challengeKey:key,flag:flagEl?flagEl.value:''});
}
async function addChallenge(){
  await api('addChallenge',{title:$('ncTitle').value,category:$('ncCategory').value,where:$('ncWhere').value,
    difficulty:$('ncDiff').value,points:$('ncPoints').value,requiresFlag:$('ncFlag').checked,briefing:$('ncBrief').value});
}
async function delChallenge(key){ if(confirm('Delete this challenge?')) await api('deleteChallenge',{challengeKey:key}); }
async function resetSeason(){ if(confirm('Reset the season? Points and activity wipe; members, challenges and champion stay.')) await api('resetSeason',{}); }

// Spot the Phish — 5 rounds, 4/5 to clear (honor-system claim above)
const PHISH = [
  {msg:'"Your package is held. Pay $1.99 redelivery fee: bit.ly/pkg-fee-now"', phish:true, tell:'Short link + tiny fee + urgency. Real carriers do not collect fees by random text link.'},
  {msg:'Your bank app notification: "New sign-in detected. Was this you?" (inside the official app)', phish:false, tell:'Inside the official app, no link, no ask for codes. That is how legit alerts work.'},
  {msg:'"IRS: warrant issued. Call this number and pay by gift card today."', phish:true, tell:'Threats + gift cards. The IRS never does either.'},
  {msg:'"Hey, it is your cousin. New number. Can you send $200 real quick?"', phish:true, tell:'New number + money + hurry. Verify through a number you already trust.'},
  {msg:'A shipping email from the store you ordered from, order number matches, tracking link on the store domain.', phish:false, tell:'Expected, matches your order, real domain. Still fine to open the store app directly instead.'}
];
let phishIdx = 0, phishScore = 0;
function renderPhish(){
  const el = $('phish'); if (!el) return;
  if (phishIdx >= PHISH.length) {
    el.innerHTML = `<p class="big">${phishScore}/5</p><p>${phishScore>=4?'Cleared. Claim Spot the Phish on the board above.':'Need 4/5 — run it back.'}</p>
      <button onclick="phishIdx=0;phishScore=0;renderPhish()">Play again</button>`; return;
  }
  const q = PHISH[phishIdx];
  el.innerHTML = `<p class="dim">Round ${phishIdx+1}/5 · score ${phishScore}</p><p>${esc(q.msg)}</p>
    <div class="row"><button onclick="answerPhish(true)">Phish</button><button onclick="answerPhish(false)">Legit</button></div>
    <p id="phishTell" class="dim"></p>`;
}
function answerPhish(saidPhish){
  const q = PHISH[phishIdx];
  if (saidPhish === q.phish) phishScore++;
  $('phishTell').textContent = (saidPhish === q.phish ? 'Right. ' : 'Wrong. ') + q.tell;
  phishIdx++; setTimeout(renderPhish, 2600);
}
load();
