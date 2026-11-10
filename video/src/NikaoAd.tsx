import React from 'react';
import { AbsoluteFill, Sequence, staticFile } from 'remotion';
import { Audio } from '@remotion/media';
import tl from './timeline.json';
import beats from './beats-main.json';
import { Try } from './Phone';
import { Intro } from './scenes/Intro';
import { TryScene } from './scenes/TryScene';
import { PhoneDown } from './scenes/PhoneDown';
import { Prayer } from './scenes/Prayer';
import { Verse } from './scenes/Verse';
import { EndCard } from './scenes/EndCard';

// Scene times live in timeline.json, because scripts/music.mjs reads the same times
// to put the heartbeat, block chimes and calm pad in sync with the picture.
const m = tl.main;

export const NikaoAd: React.FC = () => (
  <AbsoluteFill style={{ background: '#030504' }}>
    <Sequence name="Intro" from={m.intro.from} durationInFrames={m.intro.dur}>
      <Intro />
    </Sequence>
    {(m.tries as Try[]).map((tr) => (
      <Sequence key={tr.n} name={`Try ${tr.n}`} from={tr.from} durationInFrames={tr.dur}>
        <TryScene tr={tr} partner={tl.partner} beats={beats} />
      </Sequence>
    ))}
    <Sequence name="Phone down" from={m.phoneDown.from} durationInFrames={m.phoneDown.dur}>
      <PhoneDown />
    </Sequence>
    <Sequence name="Prayer" from={m.prayer.from} durationInFrames={m.prayer.dur}>
      <Prayer />
    </Sequence>
    <Sequence name="Verse" from={m.verse.from} durationInFrames={m.verse.dur}>
      <Verse />
    </Sequence>
    <Sequence name="End card" from={m.end.from} durationInFrames={m.end.dur}>
      <EndCard />
    </Sequence>
    <Audio src={staticFile('music-main.wav')} />
  </AbsoluteFill>
);
