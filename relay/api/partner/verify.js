import { randomUUID } from 'node:crypto';
import { limited, redis, route, validPhone } from '../_lib.js';

// Code matches → partner opted in. Returns a token bound to that partner only.
export default route(async ({ partnerPhone, code }) => {
  if (!validPhone(partnerPhone) || typeof code !== 'string') return [400, { error: 'Missing number or code.' }];
  if (await limited(`rl:verify:${partnerPhone}`, 5, 600)) return [429, { error: 'Too many tries. Send a new code in 10 minutes.' }];

  const saved = JSON.parse((await redis('GET', `code:${partnerPhone}`)) ?? 'null');
  if (!saved || saved.code !== code) return [400, { error: "That code doesn't match. Check it with your partner." }];

  const token = randomUUID();
  await redis('SET', `tok:${token}`, JSON.stringify({ phone: partnerPhone, user: saved.user }));
  await redis('DEL', `code:${partnerPhone}`);
  return [200, { token }];
});
