import React from 'react';
import { Composition } from 'remotion';
import tl from './timeline.json';
import { NikaoAd } from './NikaoAd';
import { VpnShort } from './VpnShort';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="NikaoAd" component={NikaoAd} durationInFrames={tl.main.total} fps={tl.fps} width={1080} height={1920} />
    <Composition id="VpnShort" component={VpnShort} durationInFrames={tl.vpnShort.total} fps={tl.fps} width={1080} height={1920} />
  </>
);
