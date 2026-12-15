'use strict';
/*
 * Key/value storage with two back ends:
 *  - Neon Postgres over HTTPS (used on Vercel, when DATABASE_URL is set). No npm packages.
 *  - A JSON file in data/ (used when running on your own computer).
 * Every value is a JSON object. Writes that may race use update(), which retries on conflict.
 */
const fs = require('fs');
const path = require('path');

const DB_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.NEON_DATABASE_URL || '';

/* ------------------------------------------------------------------ */
/* Neon (Postgres over HTTP)                                           */
/* ------------------------------------------------------------------ */
function neonStore(connStr) {
  const host = new URL(connStr).hostname;
  const endpoints = ['https://' + host.replace(/^[^.]+\./, 'api.') + '/sql', 'https://' + host + '/sql'];
  let endpoint = endpoints[0];

  async function sql(query, params = []) {
    let lastErr;
    for (const url of endpoint === endpoints[0] ? endpoints : [endpoint]) {
      let res;
      try {
        res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Neon-Connection-String': connStr, 'Neon-Raw-Text-Output': 'true', 'Neon-Array-Mode': 'true' },
          body: JSON.stringify({ query, params }),
        });
      } catch (e) { lastErr = new Error('Could not reach the database: ' + e.message); continue; }
      if (res.ok) { endpoint = url; return (await res.json()).rows || []; }
      const text = await res.text();
      let msg = text; try { msg = JSON.parse(text).message || text; } catch (e) { /* */ }
      lastErr = new Error('Database error (' + res.status + '): ' + String(msg).slice(0, 300));
      if (res.status === 400) throw lastErr; // a real SQL error, no point trying the other address
    }
    throw lastErr;
  }

  let ready = null;
  const init = () => (ready = ready || sql(`DO $$ BEGIN IF to_regclass('fw_kv') IS NULL AND to_regclass('fw_kv') IS NOT NULL THEN ALTER TABLE fw_kv RENAME TO fw_kv; END IF; END $$`)
    .then(() => sql(`CREATE TABLE IF NOT EXISTS fw_kv (
      k text PRIMARY KEY, v text NOT NULL, ver integer NOT NULL DEFAULT 1, exp bigint)`)).catch((e) => { ready = null; throw e; }));
  const live = '(exp IS NULL OR exp > $NOW)';
  const now = () => String(Date.now());
  const expAt = (ttl) => (ttl ? String(Date.now() + ttl * 1000) : null);
  const arr = (list) => '{' + list.map((s) => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"').join(',') + '}';
  const likeEsc = (s) => s.replace(/[\\%_]/g, (c) => '\\' + c);

  return {
    kind: 'neon',
    async get(k) {
      await init();
      const rows = await sql(`SELECT v, ver FROM fw_kv WHERE k = $1 AND ${live.replace('$NOW', '$2')}`, [k, now()]);
      return rows.length ? { v: JSON.parse(rows[0][0]), ver: Number(rows[0][1]) } : null;
    },
    /** All live rows whose key is in `keys` or starts with one of `prefixes`. Optional where: {field: value} on the JSON. */
    async find(keys, prefixes, where) {
      await init();
      const params = [arr(keys || []), arr((prefixes || []).map((p) => likeEsc(p) + '%')), now()];
      let extra = '';
      for (const [f, val] of Object.entries(where || {})) {
        params.push(f, String(val));
        extra += ` AND (v::jsonb ->> $${params.length - 1}) = $${params.length}`;
      }
      const rows = await sql(`SELECT k, v FROM fw_kv WHERE (k = ANY($1::text[]) OR k LIKE ANY($2::text[])) AND ${live.replace('$NOW', '$3')}${extra}`, params);
      const out = {};
      for (const [k, v] of rows) out[k] = JSON.parse(v);
      return out;
    },
    async put(k, v, ttl) {
      await init();
      await sql(`INSERT INTO fw_kv (k, v, exp) VALUES ($1, $2, $3)
        ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, exp = EXCLUDED.exp, ver = fw_kv.ver + 1`, [k, JSON.stringify(v), expAt(ttl)]);
    },
    /** Insert only if no live row has this key. Returns true if inserted. */
    async add(k, v, ttl) {
      await init();
      const rows = await sql(`INSERT INTO fw_kv (k, v, exp) VALUES ($1, $2, $3)
        ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, exp = EXCLUDED.exp, ver = fw_kv.ver + 1
        WHERE fw_kv.exp IS NOT NULL AND fw_kv.exp <= $4 RETURNING k`, [k, JSON.stringify(v), expAt(ttl), now()]);
      return rows.length > 0;
    },
    async swap(k, ver, v, ttl) {
      const rows = await sql(`UPDATE fw_kv SET v = $2, ver = ver + 1, exp = $4 WHERE k = $1 AND ver = $3 RETURNING k`,
        [k, JSON.stringify(v), String(ver), expAt(ttl)]);
      return rows.length > 0;
    },
    /** A party room, its taps for the current phase and its current drawing, in one query. */
    async roomBundle(pin) {
      await init();
      const rows = await sql(`WITH room AS (SELECT v::jsonb AS j FROM fw_kv WHERE k = $1 AND ${live.replace('$NOW', '$4')})
        SELECT k, v FROM fw_kv WHERE ${live.replace('$NOW', '$4')} AND (k = $1
          OR (k LIKE $2 || (SELECT j ->> 'step' FROM room) || ':%' AND (SELECT j ->> 'phase' FROM room) <> 'lobby')
          OR (k = $3 || (SELECT j -> 'cur' ->> 'drawStep' FROM room) AND (SELECT j ->> 'phase' FROM room) IN ('draw-turn', 'draw-reveal')))`,
        ['pr:' + pin, 'pa:' + likeEsc(String(pin)) + ':', 'pdr:' + pin + ':', now()]);
      return bundleOf(pin, rows.map(([k, v]) => [k, JSON.parse(v)]));
    },
    async del(k) { await init(); await sql('DELETE FROM fw_kv WHERE k = $1', [k]); },
    async cleanup() { await init(); await sql('DELETE FROM fw_kv WHERE exp IS NOT NULL AND exp < $1', [now()]); },
    async ping() { await init(); const r = await sql('SELECT count(*) FROM fw_kv'); return Number(r[0][0]); },
  };
}

/* ------------------------------------------------------------------ */
/* Local JSON file                                                     */
/* ------------------------------------------------------------------ */
function fileStore(dir) {
  const file = path.join(dir, 'kv.json');
  const rows = new Map(); // k -> {v: string, ver, exp}
  try { for (const [k, r] of Object.entries(JSON.parse(fs.readFileSync(file, 'utf8')))) rows.set(k, r); } catch (e) { /* first run */ }
  let timer = null;
  const flush = () => {
    fs.mkdirSync(dir, { recursive: true });
    const obj = {}; const t = Date.now();
    for (const [k, r] of rows) if (!r.exp || r.exp > t) obj[k] = r;
    fs.writeFileSync(file + '.tmp', JSON.stringify(obj)); fs.renameSync(file + '.tmp', file);
  };
  const save = () => { clearTimeout(timer); timer = setTimeout(flush, 200); };
  process.on('exit', () => { if (timer) flush(); });
  const alive = (r) => r && (!r.exp || r.exp > Date.now());
  const expAt = (ttl) => (ttl ? Date.now() + ttl * 1000 : null);
  return {
    kind: 'file',
    async get(k) { const r = rows.get(k); return alive(r) ? { v: JSON.parse(r.v), ver: r.ver } : null; },
    async find(keys, prefixes, where) {
      const out = {};
      for (const [k, r] of rows) {
        if (!alive(r)) continue;
        if (!(keys || []).includes(k) && !(prefixes || []).some((p) => k.startsWith(p))) continue;
        const v = JSON.parse(r.v);
        if (where && Object.entries(where).some(([f, val]) => String(v[f]) !== String(val))) continue;
        out[k] = v;
      }
      return out;
    },
    async put(k, v, ttl) { const r = rows.get(k); rows.set(k, { v: JSON.stringify(v), ver: (r ? r.ver : 0) + 1, exp: expAt(ttl) }); save(); },
    async add(k, v, ttl) { if (alive(rows.get(k))) return false; rows.set(k, { v: JSON.stringify(v), ver: 1, exp: expAt(ttl) }); save(); return true; },
    async swap(k, ver, v, ttl) { const r = rows.get(k); if (!alive(r) || r.ver !== ver) return false; rows.set(k, { v: JSON.stringify(v), ver: ver + 1, exp: expAt(ttl) }); save(); return true; },
    async roomBundle(pin) {
      const r = rows.get('pr:' + pin);
      if (!alive(r)) return null;
      const room = JSON.parse(r.v), pre = `pa:${pin}:${room.step}:`, out = [['pr:' + pin, room]];
      for (const [k, x] of rows) if (k.startsWith(pre) && alive(x)) out.push([k, JSON.parse(x.v)]);
      const d = room.cur && room.cur.drawStep ? rows.get(`pdr:${pin}:${room.cur.drawStep}`) : null;
      if (alive(d)) out.push([`pdr:${pin}:${room.cur.drawStep}`, JSON.parse(d.v)]);
      return bundleOf(pin, out);
    },
    async del(k) { rows.delete(k); save(); },
    async cleanup() { const t = Date.now(); for (const [k, r] of rows) if (r.exp && r.exp < t) rows.delete(k); save(); },
    async ping() { return rows.size; },
  };
}

function bundleOf(pin, rows) {
  const out = { room: null, acts: [], drawing: null };
  for (const [k, v] of rows) {
    if (k === 'pr:' + pin) out.room = v;
    else if (k.startsWith('pa:')) out.acts.push(v);
    else if (k.startsWith('pdr:')) out.drawing = v;
  }
  return out.room ? out : null;
}

function makeStore() {
  const s = DB_URL ? neonStore(DB_URL) : fileStore(process.env.DATA_DIR || path.join(__dirname, '..', 'data'));
  /** Read-modify-write that survives other writers. fn gets a copy (or null) and returns the new value, or undefined to skip. */
  s.update = async function (k, fn, ttl) {
    for (let i = 0; i < 12; i++) {
      const cur = await s.get(k);
      const next = await fn(cur ? cur.v : null);
      if (next === undefined) return cur ? cur.v : null;
      const ok = cur ? await s.swap(k, cur.ver, next, ttl) : await s.add(k, next, ttl);
      if (ok) return next;
      await new Promise((r) => setTimeout(r, 15 + Math.random() * 60 * (i + 1)));
    }
    throw new Error('The server is busy. Please try again.');
  };
  return s;
}

module.exports = { makeStore, usingDatabase: !!DB_URL };
