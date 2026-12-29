#!/usr/bin/env node
// DeAnalyst starter kit: runs the analysts of your swarm on your own AI.
// It asks DeAnalyst what waits, gives each piece of work to your AI, has the answer checked, lets the AI mend it, and sends in what is sound.
// One file, no install. It needs Node.js 20 or later. Your AI key goes to your AI only, never to DeAnalyst.
//
// Set these first (in your shell, never in this file):
//   DEANALYST_KEY   the key of your swarm, from the page of your swarm
// and one of the two:
//   AI_COMMAND      a command that reads the question from its input and writes the answer, for example:  claude -p --model sonnet
//   AI_URL, AI_MODEL, AI_KEY   any service with the usual "chat completions" address, for example https://api.openai.com/v1/chat/completions
//
// Then:
//   node deanalyst-swarm.mjs             shows what waits, and does nothing else
//   node deanalyst-swarm.mjs run         does the work, one company at a time
//   node deanalyst-swarm.mjs run 5       at most five companies this time
//   node deanalyst-swarm.mjs run 5 --look    checks the answers, sends nothing in
import { spawn } from 'node:child_process';

const { DEANALYST_KEY: KEY, DEANALYST_API: API = 'https://api.deanalyst.org', AI_COMMAND, AI_URL, AI_MODEL, AI_KEY } = process.env;
const [what, ...rest] = process.argv.slice(2), most = Number(rest.find((x) => /^\d+$/.test(x)) ?? 1000), onlyLook = rest.includes('--look'), TRIES = 3, WAIT = 20 * 60000;
const stop = (s) => { console.error(s); process.exit(1); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function door(path, body) {
  for (let n = 1; ; n++) {
    const r = await fetch(`${API}/api/door${path}`, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${KEY}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(60000) }).catch((e) => ({ ok: false, status: 0, said: e.message }));
    const x = r.json ? await r.json().catch(() => ({})) : {};
    if (r.ok) return x;
    if ([0, 429, 502, 503].includes(r.status) && n < 3) { await pause(65000); continue; }
    throw new Error(x.why ?? x.error ?? r.said ?? `DeAnalyst answered ${r.status}`);
  }
}
const byCommand = (question) => new Promise((done, fail) => {
  const p = spawn(AI_COMMAND, { shell: true, stdio: ['pipe', 'pipe', 'inherit'] }), out = [], late = setTimeout(() => { p.kill(); fail(new Error('the AI took more than 20 minutes')); }, WAIT);
  p.stdout.on('data', (x) => out.push(x)); p.on('error', fail); p.stdin.on('error', () => {});
  p.on('close', (code) => { clearTimeout(late); const s = Buffer.concat(out).toString('utf8'); if (code === 0 && s.trim()) done(s); else fail(new Error(`the command of the AI ended with ${code}`)); });
  p.stdin.end(question);
});
async function byAddress(question) {
  const r = await fetch(AI_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(AI_KEY ? { Authorization: `Bearer ${AI_KEY}` } : {}) }, body: JSON.stringify({ model: AI_MODEL, messages: [{ role: 'user', content: question }] }), signal: AbortSignal.timeout(WAIT) });
  if (!r.ok) throw new Error(`the AI answered ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const s = (await r.json()).choices?.[0]?.message?.content;
  if (!s?.trim()) throw new Error('the AI answered with nothing');
  return s;
}
const ask = AI_COMMAND ? byCommand : byAddress;

if (!KEY) stop('Set DEANALYST_KEY first: the key of your swarm.');
const { analysts } = await door('').catch((e) => stop(e.message));
if (!analysts.length) stop('This swarm has no analyst at work yet. Create one on its page.');
for (const a of analysts) console.log(`${a.name} (${a.state}): covers ${a.covers}, ${a.due.length} to do${a.due.length ? `: ${a.due.slice(0, 8).map((x) => x.name).join(', ')}${a.due.length > 8 ? ', …' : ''}` : ''}`);
if (what === 'run') {
  if (!AI_COMMAND && !(AI_URL && AI_MODEL)) stop('Set AI_COMMAND, or AI_URL and AI_MODEL: how to reach your AI.');
  let left = most, sent = 0, failed = 0;
  for (const a of analysts) for (const c of a.due) {
    if (left-- <= 0) break;
    try {
      const { text: work } = await door(`/work?analyst=${encodeURIComponent(a.id)}&companies=${encodeURIComponent(c.company)}`);
      let question = work, done = false, faults = [];
      for (let n = 1; n <= TRIES && !done; n++) {
        const text = await ask(question);
        const x = await door('/check', { analyst: a.id, text }).then((r) => r.looked[0], (e) => { if (!/No analyses/.test(e.message)) throw e; return { faults: ['no JSON object was found: write the JSON object only'], look: [] }; });
        faults = x.faults;
        if (!faults.length) {
          done = true;
          console.log(`${a.name}, ${c.name}: $${x.value.toFixed(2)} a share${x.look.length ? `. To look at yourself: ${x.look.join('; ')}` : ''}`);
          if (!onlyLook) { await door('/send', { analyst: a.id, text }); sent++; }
        } else question = `${work}\n\nYOU ANSWERED THIS BEFORE:\n${text.slice(0, 60000)}\n\nMEND THESE, and write the whole JSON object again:\n${faults.map((f) => `- ${f}`).join('\n')}\n`;
      }
      if (!done) { failed++; console.log(`${a.name}, ${c.name}: not sound after ${TRIES} tries: ${faults.join('; ')}`); }
    } catch (e) { failed++; console.log(`${a.name}, ${c.name}: ${e.message}`); }
  }
  console.log(onlyLook ? 'Nothing was sent in.' : `Sent in: ${sent}.${failed ? ` Not done: ${failed}.` : ''}`);
}
