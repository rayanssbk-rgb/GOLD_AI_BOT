import React from 'react';
import { Composition } from 'remotion';
import { Main, FPS, W, H, DUR } from './Main';
import { Marches3D, DUR as MDUR } from './Marches3D';
import { StickerWalk, SW_FPS, SW_DUR } from './StickerWalk';
import { PS2Rue, PS2_FPS, PS2_DUR } from './PS2Rue';
export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Sommet" component={Main} durationInFrames={DUR * FPS} fps={FPS} width={W} height={H} />
    <Composition id="Marches3D" component={Marches3D} durationInFrames={Math.round(MDUR * FPS)} fps={FPS} width={W} height={H} />
    <Composition id="StickerWalk" component={StickerWalk} durationInFrames={SW_DUR * SW_FPS} fps={SW_FPS} width={1080} height={1920} />
    <Composition id="PS2Rue" component={PS2Rue} durationInFrames={PS2_DUR * PS2_FPS} fps={PS2_FPS} width={1080} height={960} />
  </>
);
