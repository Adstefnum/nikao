import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { DOWN, HOLD, LAP, Room, mixPose } from '../Room';

export const PhoneDown: React.FC = () => {
  const f = useCurrentFrame();
  const ease = { extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const, easing: Easing.inOut(Easing.cubic) };
  const k1 = interpolate(f, [18, 58], [0, 1], ease);
  const k2 = interpolate(f, [62, 96], [0, 1], ease);
  const hold = { ...HOLD, lightColor: '52,199,123' };
  const pose = k2 > 0 ? mixPose(LAP, DOWN, k2) : mixPose(hold, LAP, k1);
  const zoom = interpolate(f, [0, 120], [1.25, 1.05], ease);
  const fadeIn = interpolate(f, [0, 8], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ opacity: fadeIn }}>
      <AbsoluteFill style={{ transform: `scale(${zoom})`, transformOrigin: '540px 1150px' }}>
        <Room pose={pose} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
