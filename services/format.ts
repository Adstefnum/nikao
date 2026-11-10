export const when = (ms: number) =>
  new Date(ms).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export const fmtMin = (m: number) => (m >= 1440 ? `${Math.round(m / 1440)} day${m >= 2880 ? 's' : ''}` : m >= 60 ? `${Math.round(m / 60)} h` : `${m} min`);

export const lockLabel = (lock: any) =>
  lock.type === 'none' ? 'Not locked: anything can be changed'
  : lock.type === 'delay' ? `Loosening waits ${fmtMin(lock.minutes)}`
  : lock.type === 'until' ? `Nothing loosens until ${when(lock.until)}`
  : lock.type === 'random' ? `Type ${lock.length} random characters to loosen`
  : 'Your partner approves loosening';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const dayName = (d: number) => DAYS[d];

export function describeSchedule(b: { schedule: { days: number[]; start: string; end: string }[]; until: number; limitMin: number; pausedUntil: number }) {
  const now = Date.now();
  const parts: string[] = [];
  if (b.pausedUntil > now) parts.push(`paused until ${when(b.pausedUntil)}`);
  if (b.until > now) parts.push(`until ${when(b.until)}`);
  else if (b.until > 0 && !b.schedule.length) parts.push('finished');
  for (const w of b.schedule) parts.push(`${w.days.length === 7 ? 'Every day' : w.days.map(dayName).join(' ')} ${w.start}–${w.end}`);
  if (b.limitMin > 0) parts.push(`after ${fmtMin(b.limitMin)} a day`);
  return parts.join(' · ') || 'Always';
}
