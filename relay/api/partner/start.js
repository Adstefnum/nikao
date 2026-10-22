import { randomInt } from 'node:crypto';
import { cleanName, limited, redis, route, sendWhatsApp, validPhone } from '../_lib.js';

// Sends the partner a one-time code. Giving it to the user is their opt-in.
export default route(async ({ userName, partnerName, partnerPhone }) => {
  const user = cleanName(userName);
  const partner = cleanName(partnerName);
  if (!user || !partner || !validPhone(partnerPhone)) return [400, { error: 'Check the name and number (include the country code, e.g. +370…).' }];
  if (await limited(`rl:start:${partnerPhone}`, 3, 600)) return [429, { error: 'Too many codes sent. Wait 10 minutes.' }];

  const code = String(randomInt(100000, 1000000));
  await redis('SET', `code:${partnerPhone}`, JSON.stringify({ code, user }), 'EX', 600);
  await sendWhatsApp(
    partnerPhone,
    `Hi ${partner}, ${user} wants you as their accountability partner on Nikao.\n\n` +
      `If you agree, give them this code: ${code}\n\n` +
      `When they're struggling, they tap a tag and you get a message here asking you to call them. ` +
      `Save this number so you don't miss it.`,
  );
  return [200, { ok: true }];
});
