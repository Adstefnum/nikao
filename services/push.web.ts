// Web partner view: while the page is open, an active alarm beeps (Web Audio) and shows
// a browser notification. Browsers allow sound only after a tap: enableSound().
let ctx: AudioContext | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let shown = '';

export const initPush = () => {};
export const registerPush = async () => false;

export async function enableSound() {
  ctx ??= new AudioContext();
  await ctx.resume().catch(() => {});
  if (typeof Notification !== 'undefined' && Notification.permission === 'default') await Notification.requestPermission().catch(() => {});
  return ctx.state === 'running';
}

const beep = () => {
  if (!ctx || ctx.state !== 'running') return;
  [0, 0.45].forEach((d, i) => {
    const o = ctx!.createOscillator();
    const g = ctx!.createGain();
    o.frequency.value = i ? 988 : 784;
    g.gain.setValueAtTime(0.4, ctx!.currentTime + d);
    g.gain.exponentialRampToValueAtTime(0.001, ctx!.currentTime + d + 0.35);
    o.connect(g).connect(ctx!.destination);
    o.start(ctx!.currentTime + d);
    o.stop(ctx!.currentTime + d + 0.4);
  });
};

/** Starts or stops the alarm; `text` is the notification (shown once per alarm). */
export function ring(on: boolean, text: string) {
  if (!on) {
    if (timer) clearInterval(timer);
    timer = null;
    return;
  }
  if (!timer) (beep(), (timer = setInterval(beep, 2000)));
  if (shown !== text && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    shown = text;
    try {
      new Notification('Nikao: call now', { body: text, requireInteraction: true });
    } catch {}
  }
}
