// Pure cooldown/daily-cap logic, kept free of RN imports so `npm test` can run it in node.

export const DAILY_CAP_MIN = 60;
export const TEST_SECONDS = 30;

export type Session = { until: number; enforced: boolean; test: boolean };
export type Usage = { day: string; minutes: number };

/** Set by the in-app panic button just before it opens /sos. In memory only, so a nikao:// link from elsewhere cannot set it. */
export const panic = { armed: false };

const dayOf =(ms: number) => new Date(ms).toDateString(); // local calendar day

/**
 * A tap starts a session unless one is already running (repeat taps never restart
 * the timer or re-alert). Enforcement stops once today's locked minutes hit the cap;
 * the screen still shows and the partner is still alerted.
 */
export function startSession(
  now: number,
  cooldownMin: number,
  current: Session | null,
  usage: Usage | null,
  test = false,
): { session: Session; usage: Usage; isNew: boolean } {
  const today = usage?.day === dayOf(now) ? usage : { day: dayOf(now), minutes: 0 };
  if (current && current.until > now) return { session: current, usage: today, isNew: false };
  if (test) return { session: { until: now + TEST_SECONDS * 1000, enforced: true, test }, usage: today, isNew: true };

  const lockMin = Math.max(0, Math.min(cooldownMin, DAILY_CAP_MIN - today.minutes));
  return {
    session: { until: now + cooldownMin * 60_000, enforced: lockMin > 0, test },
    usage: { day: today.day, minutes: today.minutes + lockMin },
    isNew: true,
  };
}
