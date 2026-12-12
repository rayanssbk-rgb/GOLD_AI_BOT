import React from 'react';
import { Composition } from 'remotion';
import { Main, FPS, W, H, DUR } from './Main';
import { Marches3D, DUR as MDUR } from './Marches3D';
import { StickerWalk, SW_FPS, SW_DUR } from './StickerWalk';
import { PS2Rue, PS2_FPS, PS2_DUR } from './PS2Rue';
import { PS2Marche, PM_FPS, PM_DUR } from './PS2Marche';
import { PubBleu, PB_FPS, PB_DUR } from './PubBleu';
import { QuartierCiel, QuartierVoiture, QuartierReve, Q_FPS, Q_DUR } from './Quartier3D';
import { NeonQuartier, NQ_FPS, NQ_DUR } from './NeonQuartier';
import { Asteroide, AST_FPS, AST_DUR } from './Asteroide';
import { OceanVide, OC_FPS, OC_DUR, OC_W, OC_H } from './OceanVide';
import { TroisiemeGuerre, WW_FPS, WW_DUR, WW_W, WW_H } from './TroisiemeGuerre';
import { JeuneEntreprendre, JE_FPS, JE_DUR, JE_W, JE_H } from './JeuneEntreprendre';
export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Sommet" component={Main} durationInFrames={DUR * FPS} fps={FPS} width={W} height={H} />
    <Composition id="Marches3D" component={Marches3D} durationInFrames={Math.round(MDUR * FPS)} fps={FPS} width={W} height={H} />
    <Composition id="StickerWalk" component={StickerWalk} durationInFrames={SW_DUR * SW_FPS} fps={SW_FPS} width={1080} height={1920} />
    <Composition id="PS2Rue" component={PS2Rue} durationInFrames={PS2_DUR * PS2_FPS} fps={PS2_FPS} width={1080} height={960} />
    <Composition id="PS2Marche" component={PS2Marche} durationInFrames={PM_DUR * PM_FPS} fps={PM_FPS} width={1080} height={1920} />
    <Composition id="PubBleu" component={PubBleu} durationInFrames={PB_DUR * PB_FPS} fps={PB_FPS} width={1080} height={1920} />
    <Composition id="QuartierCiel" component={QuartierCiel} durationInFrames={Math.round(Q_DUR.ciel * Q_FPS)} fps={Q_FPS} width={1080} height={1920} />
    <Composition id="QuartierVoiture" component={QuartierVoiture} durationInFrames={Math.round(Q_DUR.voiture * Q_FPS)} fps={Q_FPS} width={1080} height={1920} />
    <Composition id="QuartierReve" component={QuartierReve} durationInFrames={Math.round(Q_DUR.reve * Q_FPS)} fps={Q_FPS} width={1080} height={1920} />
    <Composition id="NeonQuartier" component={NeonQuartier} durationInFrames={NQ_DUR * NQ_FPS} fps={NQ_FPS} width={1080} height={1920} />
    <Composition id="JeuneEntreprendre" component={JeuneEntreprendre} durationInFrames={JE_DUR * JE_FPS} fps={JE_FPS} width={JE_W} height={JE_H} />
    <Composition id="TroisiemeGuerre" component={TroisiemeGuerre} durationInFrames={WW_DUR * WW_FPS} fps={WW_FPS} width={WW_W} height={WW_H} />
    <Composition id="OceanVide" component={OceanVide} durationInFrames={Math.round(OC_DUR * OC_FPS)} fps={OC_FPS} width={OC_W} height={OC_H} />
    <Composition id="Asteroide" component={Asteroide} durationInFrames={AST_DUR * AST_FPS} fps={AST_FPS} width={1080} height={1920} />
  </>
);
