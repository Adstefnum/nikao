// Shared helpers (underscore = not a route). Zero deps: Upstash REST + OpenWA REST via fetch.

export async function redis(...command) {
  const res = await fetch(process.env.KV_REST_API_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.KV_REST_API_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  });
  if (!res.ok) throw new Error(`redis ${res.status}`);
  return (await res.json()).result;
}

/** true if `key` has been hit more than `max` times in the last `windowSec`. */
export async function limited(key, max, windowSec) {
  const n = await redis('INCR', key);
  if (n === 1) await redis('EXPIRE', key, windowSec);
  return n > max;
}

export async function sendWhatsApp(phone, text) {
  const { OPENWA_BASE_URL, OPENWA_SESSION, OPENWA_API_KEY } = process.env;
  const res = await fetch(`${OPENWA_BASE_URL}/api/sessions/${OPENWA_SESSION}/messages/send-text`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-API-Key': OPENWA_API_KEY },
    body: JSON.stringify({ chatId: `${phone.replace(/\D/g, '')}@c.us`, text }),
  });
  if (!res.ok) throw new Error(`openwa ${res.status}: ${await res.text()}`);
}

export const validPhone = (p) => typeof p === 'string' && /^\+\d{8,15}$/.test(p);
// Names go into messages sent from the Nikao number: letters only, so no links or lures.
export const cleanName = (n) =>
  typeof n === 'string' && /^[\p{L}][\p{L} '\-]{0,29}$/u.test(n.trim()) ? n.trim() : '';
export const clientIp = (req) => String(req.headers?.['x-forwarded-for'] ?? 'unknown').split(',')[0].trim();

/** POST-only JSON handler with uniform errors. */
export const route = (fn) => async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const [status, body] = await fn(req.body ?? {}, req);
    res.status(status).json(body);
  } catch (e) {
    console.error(e);
    res.status(502).json({ error: "Couldn't send right now. Try again in a minute." });
  }
};
