/**
 * Vercel Serverless Function: Persistent Math Game Participants Roster API
 * Stores Number, Roll, Name, Status (active/eliminated), and Round Note in Upstash Redis.
 * Uses native fetch against the Upstash REST API (zero npm dependencies required).
 */

const ROSTER_KEY = 'mathgame:participants';
const MAX_PARTICIPANTS = 2000;

function getRedisConfig() {
  const url = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
  if (!url || !token) return null;
  return { url, token };
}

function sanitizeRows(rows) {
  if (!Array.isArray(rows)) return [];
  const cleaned = [];
  for (let i = 0; i < rows.length && cleaned.length < MAX_PARTICIPANTS; i++) {
    const r = rows[i] || {};
    const number = String(r.number ?? '').trim().slice(0, 40);
    const roll = String(r.roll ?? '').trim().slice(0, 60);
    const name = String(r.name ?? '').trim().slice(0, 120);
    const status = r.status === 'eliminated' ? 'eliminated' : 'active';
    const note = String(r.note ?? '').trim().slice(0, 80);
    if (!number && !roll && !name && !note) continue;
    cleaned.push({ number, roll, name, status, note });
  }
  return cleaned;
}

async function readBodyJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');

  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  const redis = getRedisConfig();
  if (!redis) {
    return res.status(200).json({
      ok: false,
      configured: false,
      participants: [],
      message: 'No Vercel KV / Upstash Redis environment variables configured.'
    });
  }

  try {
    if (req.method === 'GET') {
      const resp = await fetch(`${redis.url}/get/${encodeURIComponent(ROSTER_KEY)}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${redis.token}`
        }
      });

      if (!resp.ok) {
        throw new Error(`Redis GET failed (${resp.status})`);
      }

      const data = await resp.json();
      let participants = [];
      if (typeof data.result === 'string' && data.result.length > 0) {
        try {
          const parsed = JSON.parse(data.result);
          participants = sanitizeRows(parsed);
        } catch (_) {
          participants = [];
        }
      }

      return res.status(200).json({
        ok: true,
        configured: true,
        participants
      });
    }

    if (req.method === 'PUT' || req.method === 'POST') {
      const body = await readBodyJson(req);
      const participants = sanitizeRows(body.participants);

      const resp = await fetch(`${redis.url}/set/${encodeURIComponent(ROSTER_KEY)}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${redis.token}`
        },
        body: JSON.stringify(participants)
      });

      if (!resp.ok) {
        throw new Error(`Redis SET failed (${resp.status})`);
      }

      return res.status(200).json({
        ok: true,
        configured: true,
        count: participants.length,
        participants,
        updatedAt: new Date().toISOString()
      });
    }

    res.setHeader('Allow', 'GET, POST, PUT');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      configured: true,
      error: err && err.message ? err.message : 'Database error'
    });
  }
};
