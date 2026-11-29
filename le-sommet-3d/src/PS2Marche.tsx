// Épisode test « style PS2 » en vue première personne : à l'aube, on regarde autour de soi sur la place,
// puis on marche dans l'allée de pins entre les lampadaires. Bras en doudoune noire visibles à l'écran.
import React, { useMemo } from 'react';
import { AbsoluteFill, interpolate, Easing, useCurrentFrame } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import * as THREE from 'three';
import { Scene, CamPose, lam } from './PS2Rue';

export const PM_FPS = 30;
export const PM_DUR = 15;
const W = 1080, H = 1920;

const AL = 0.87;                                   // orientation de l'allée
const D = [Math.sin(AL), -Math.cos(AL)];
const WALK0 = 5.2;                                 // début de la marche (s)
const SPEED = 1.35;                                // m/s

function pose(t: number): CamPose & { phase: number; walking: number } {
  // 0 -> 3.6 s : regard autour de soi (petite rue à l'ouest -> allée), puis marche
  const look = interpolate(t, [0, 3.2, 5.0], [0.40, 0.30, -AL], { easing: Easing.inOut(Easing.sin), extrapolateRight: 'clamp' });
  const pitchLook = interpolate(t, [0, 3.0, 4.2, 5.0], [0.03, 0.03, 0.0, -0.02], { extrapolateRight: 'clamp' });
  const walking = interpolate(t, [WALK0 - 0.3, WALK0 + 0.6], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  // distance parcourue (démarrage progressif)
  const tw = Math.max(0, t - WALK0);
  const dist = SPEED * (tw - 0.45 * (1 - Math.exp(-tw / 0.45)));
  const phase = 2 * Math.PI * 0.92 * dist / SPEED;        // ~1,85 pas / s
  const bob = 0.035 * Math.cos(2 * phase) * walking;
  const sway = 0.018 * Math.sin(phase) * walking;
  // petit regard vers la gauche puis la droite pendant la marche (on observe l'allée)
  const glance = 0.16 * Math.sin((t - WALK0) * 0.55) * walking * interpolate(t, [10, 12], [1, 0.4], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const yaw = look + glance;
  const off = 1.7;  // on marche à droite du panneau, côté sable
  const px = 0.6 + D[0] * dist + Math.cos(AL) * (sway + off * walking), pz = -0.2 + D[1] * dist + Math.sin(AL) * (sway + off * walking);
  return { pos: [px, 1.72 + bob, pz], yaw, pitch: pitchLook + 0.012 * Math.sin(2 * phase) * walking, roll: 0.008 * Math.sin(phase) * walking, fov: 70, phase, walking };
}

// bras en doudoune noire + mains, accrochés à la caméra
const Arms: React.FC<{ p: ReturnType<typeof pose>; t: number }> = ({ p, t }) => {
  const mat = useMemo(() => ({
    puff: lam({ color: '#17171a', fog: false }),
    puff2: lam({ color: '#0e0e10', fog: false }),
    skin: lam({ color: '#b98262', fog: false }),
  }), []);
  const arm = (side: 1 | -1) => {
    const sw = Math.sin(p.phase + (side > 0 ? 0 : Math.PI)) * p.walking;
    const idle = 0.02 * Math.sin(t * 1.3 + side);
    // bras qui se balance : on voit la main monter dans le bas du cadre quand le bras passe devant
    const x = 0.29 * side, y = -0.40 + 0.09 * Math.max(0, sw) + idle, z = -0.26 - 0.14 * sw;
    const rx = -0.30 + 0.55 * sw;
    return (
      <group key={side} position={[x, y, z]} rotation={[rx, 0.2 * side, 0.12 * side, 'YXZ']}>
        {/* manche matelassée : boudins */}
        {[1, 2, 3].map((i) => (
          <mesh key={i} position={[0, 0, 0.12 - i * 0.11]} rotation={[Math.PI / 2, 0, 0]} material={i % 2 ? mat.puff2 : mat.puff}>
            <cylinderGeometry args={[0.068 - i * 0.004, 0.072 - i * 0.004, 0.105, 7]} />
          </mesh>
        ))}
        <mesh position={[0, 0, -0.27]} rotation={[Math.PI / 2, 0, 0]} material={mat.puff2}><cylinderGeometry args={[0.05, 0.058, 0.05, 7]} /></mesh>
        {/* main (poing décontracté) */}
        <group position={[0, -0.005, -0.34]}>
          <mesh material={mat.skin}><boxGeometry args={[0.075, 0.05, 0.09]} /></mesh>
          <mesh position={[0, -0.02, -0.05]} rotation={[0.5, 0, 0]} material={mat.skin}><boxGeometry args={[0.072, 0.035, 0.05]} /></mesh>
          <mesh position={[-0.045 * side, 0.005, -0.01]} rotation={[0, 0, 0.4 * side]} material={mat.skin}><boxGeometry args={[0.025, 0.03, 0.06]} /></mesh>
        </group>
      </group>
    );
  };
  return (
    <group position={p.pos} rotation={[p.pitch, p.yaw, p.roll ?? 0, 'YXZ']}>
      {arm(1)}{arm(-1)}
    </group>
  );
};

export const PS2Marche: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / PM_FPS;
  const p = pose(t);
  const fade = interpolate(frame, [0, 12, PM_DUR * PM_FPS - 15, PM_DUR * PM_FPS], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <AbsoluteFill style={{ opacity: fade }}>
        <ThreeCanvas width={W} height={H} gl={{ antialias: false }} style={{ imageRendering: 'pixelated' }}>
          <Scene t={t} pose={p} dawn>
            <Arms p={p} t={t} />
          </Scene>
        </ThreeCanvas>
        {/* lignes télé + vignettage léger */}
        <AbsoluteFill style={{ backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.10) 0 1px, transparent 1px 4px)' }} />
        <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.45) 100%)' }} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
