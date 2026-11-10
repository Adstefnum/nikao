/** 0..1, peaks on each heartbeat and fades out. `t` is seconds from the start of the cut. */
export function pulseAt(beats: number[], t: number): number {
  let last = -1;
  for (const b of beats) {
    if (b > t) break;
    last = b;
  }
  return last < 0 ? 0 : Math.exp(-(t - last) * 7);
}
