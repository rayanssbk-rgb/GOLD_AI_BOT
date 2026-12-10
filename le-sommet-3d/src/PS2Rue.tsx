// Test « style PS2 » : la place / allée de pins de la rue 1 reconstruite en low-poly (textures pixel générées ici,
// aucun outil IA), filmée avec la même rotation de caméra que l'enregistrement, présenté côte à côte.
import React, { useMemo } from 'react';
import { AbsoluteFill, OffthreadVideo, staticFile, useCurrentFrame, interpolate, Easing } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

export const PS2_FPS = 30;
export const PS2_DUR = 3;
const PW = 540, PH = 960;           // un panneau
const LOW = 0.42;                    // résolution interne réduite (rendu PS2)

// ---------- textures pixel ----------
// mode « haute qualité » (rendu néon) : textures lissées et ombrage doux au lieu du rendu PS2
let HQ = false;
export const setHQ = (v: boolean) => { HQ = v; };
function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}
export function tex(w: number, h: number, draw: (c: CanvasRenderingContext2D, r: () => number) => void, rep: [number, number] = [1, 1], seed = 1) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d')!;
  draw(c, rng(seed));
  const t = new THREE.CanvasTexture(cv);
  if (HQ) { t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; }
  else { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export const noise = (base: [number, number, number], amp: number, w = 32) => (c: CanvasRenderingContext2D, r: () => number) => {
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    const k = (r() - 0.5) * amp;
    c.fillStyle = `rgb(${base[0] + k},${base[1] + k},${base[2] + k * 0.9})`;
    c.fillRect(x, y, 1, 1);
  }
};
function facade(wall: string, win: string, floors: number, cols: number, kind: 'yellow' | 'pink') {
  return (c: CanvasRenderingContext2D, r: () => number) => {
    const W = cols * 8, H = floors * 8;
    c.fillStyle = wall; c.fillRect(0, 0, W, H);
    for (let f = 0; f < floors; f++) for (let k = 0; k < cols; k++) {
      const x = k * 8, y = f * 8;
      if (kind === 'yellow' && k % 5 === 2 && f > 0 && f < floors - 1) {
        c.fillStyle = '#3b3a3a'; c.beginPath(); c.arc(x + 4, y + 4, 3, 0, Math.PI * 2); c.fill();   // grandes ouvertures rondes
        continue;
      }
      c.fillStyle = r() < 0.15 ? '#d8d2c0' : win; c.fillRect(x + 2, y + 2, 4, 4);
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x + 1, y + 6, 6, 1);                       // balcon
      if (kind === 'yellow') { c.fillStyle = '#f2efe6'; c.fillRect(x + 1, y + 6, 6, 1); }
    }
    if (kind === 'yellow') { c.fillStyle = '#ece7dc'; c.fillRect(0, H - 8, W, 8); for (let k = 0; k < cols; k++) { c.fillStyle = '#9aa0a6'; c.fillRect(k * 8 + 2, H - 6, 4, 5); } }
  };
}

// ---------- géométrie ----------
export const lam = (o: THREE.MeshLambertMaterialParameters) => (HQ ? new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.0, ...(o as THREE.MeshStandardMaterialParameters) }) : new THREE.MeshLambertMaterial({ flatShading: true, ...o }));

const Pine: React.FC<{ p: [number, number]; h?: number; lean?: number; seed?: number; m: Record<string, THREE.Material> }> = ({ p, h = 7, lean = 0.15, seed = 1, m }) => {
  const r = rng(seed * 97 + 3);
  const la = r() * Math.PI * 2;
  const top: [number, number, number] = [Math.cos(la) * lean * h, h, Math.sin(la) * lean * h];
  const blobs = Array.from({ length: 4 }, (_, i) => [top[0] + (r() - 0.5) * 3.2, h + 0.3 + r() * 1.0, top[2] + (r() - 0.5) * 3.2, 1.6 + r() * 1.1] as const);
  const len = Math.hypot(top[0], top[1], top[2]);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...top).normalize());
  return (
    <group position={[p[0], 0, p[1]]}>
      <mesh quaternion={q} position={[top[0] / 2, len / 2 * (top[1] / len), top[2] / 2]} material={m.bark}>
        <cylinderGeometry args={[0.18, 0.3, len, 6]} />
      </mesh>
      {blobs.map((b, i) => (
        <mesh key={i} position={[b[0], b[1], b[2]]} scale={[b[3] * 1.5, b[3] * 0.55, b[3] * 1.5]} material={i % 2 ? m.leaf : m.leaf2}>
          <icosahedronGeometry args={[1, 0]} />
        </mesh>
      ))}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[2.2, 8]} /><meshBasicMaterial color="#000" transparent opacity={0.28} depthWrite={false} /></mesh>
    </group>
  );
};

// voitures qui passent sur la route du fond (vitesse urbaine, phares allumés à l'aube)
const TRAFFIC = [
  { t0: -6.4, v: 9.5, dir: 1, color: '#c9ccd2' }, { t0: -5.8, v: 8.5, dir: -1, color: '#f2f2f2', van: true },
  { t0: -3.2, v: 10, dir: 1, color: '#1f3b6e' }, { t0: 7.0, v: 8.8, dir: -1, color: '#8c1c22' },
  { t0: 9.8, v: 9.2, dir: 1, color: '#2a2a2e' }, { t0: 12.5, v: 8.0, dir: -1, color: '#d8c9a0' },
];
const Traffic: React.FC<{ t: number; dawn: boolean }> = ({ t, dawn }) => (
  <>
    {TRAFFIC.map((c, i) => {
      const x = -13 + c.dir * (-70 + c.v * (t - c.t0));
      if (Math.abs(x + 13) > 75) return null;
      const z = -62 + (c.dir > 0 ? 1.9 : -1.9);
      return (
        <group key={i}>
          <Car p={[x, z]} rot={c.dir > 0 ? Math.PI / 2 : -Math.PI / 2} color={c.color} van={c.van} />
          {dawn && <group position={[x, 0, z]} rotation={[0, c.dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
            {[-0.6, 0.6].map((o) => <mesh key={'hf' + o} position={[o, 0.7, (c.van ? 2.4 : 2.0) + 0.01]}><boxGeometry args={[0.3, 0.14, 0.04]} /><meshBasicMaterial color="#fff6d8" /></mesh>)}
            {[-0.65, 0.65].map((o) => <mesh key={'hr' + o} position={[o, 0.75, -(c.van ? 2.4 : 2.0) - 0.01]}><boxGeometry args={[0.28, 0.14, 0.04]} /><meshBasicMaterial color="#ff2a2a" /></mesh>)}
          </group>}
        </group>
      );
    })}
  </>
);

// habitants low-poly (anonymes), petite animation d'attente
type PersonProps = { p: [number, number]; rot: number; t: number; top: string; bottom: string; skin?: string; hair?: string; h?: number; crouch?: boolean; seed?: number; phone?: boolean };
export const Person: React.FC<PersonProps> = ({ p, rot, t, top, bottom, skin = '#b07a55', hair = '#1b1512', h = 1.75, crouch = false, seed = 0, phone = false }) => {
  const k = h / 1.75;
  const br = Math.sin(t * 1.7 + seed) * 0.012;                       // respiration
  const look = Math.sin(t * 0.45 + seed * 2) * 0.5 * (Math.sin(t * 0.21 + seed) > 0 ? 1 : 0.3);
  const sway = Math.sin(t * 0.8 + seed) * 0.03;
  const M = useMemo(() => ({ top: lam({ color: top }), bottom: lam({ color: bottom }), skin: lam({ color: skin }), hair: lam({ color: hair }), dark: lam({ color: '#111' }) }), [top, bottom, skin, hair]);
  const hipY = crouch ? 0.45 : 0.92;
  return (
    <group position={[p[0], 0, p[1]]} rotation={[0, rot + sway, 0]} scale={[k, k, k]}>
      {/* jambes */}
      {[-0.1, 0.1].map((x, i) => crouch ? (
        <group key={i} position={[x, hipY, 0]}>
          <mesh position={[0, 0, 0.2]} rotation={[Math.PI / 2.2, 0, 0]} material={M.bottom}><boxGeometry args={[0.15, 0.42, 0.16]} /></mesh>
          <mesh position={[0, -0.22, 0.38]} material={M.skin}><boxGeometry args={[0.12, 0.45, 0.13]} /></mesh>
          <mesh position={[0, -0.43, 0.42]} material={M.dark}><boxGeometry args={[0.13, 0.06, 0.26]} /></mesh>
        </group>
      ) : (
        <group key={i} position={[x, 0, 0]}>
          <mesh position={[0, 0.7, 0]} material={M.bottom}><boxGeometry args={[0.16, 0.42, 0.18]} /></mesh>
          <mesh position={[0, 0.27, 0]} material={M.skin}><boxGeometry args={[0.11, 0.46, 0.12]} /></mesh>
          <mesh position={[0, 0.03, 0.05]} material={M.dark}><boxGeometry args={[0.13, 0.05, 0.27]} /></mesh>
        </group>
      ))}
      {/* buste */}
      <group position={[0, hipY, crouch ? 0.05 : 0]} rotation={[crouch ? 0.35 : 0, 0, 0]}>
        <mesh position={[0, 0.3 + br, 0]} scale={[1 + br * 3, 1, 1 + br * 3]} material={M.top}><boxGeometry args={[0.42, 0.6, 0.24]} /></mesh>
        {/* bras */}
        {[-1, 1].map((sd) => {
          const a = phone && sd > 0 ? -1.1 : crouch ? -0.9 : 0.05 + Math.sin(t * 0.9 + seed + sd) * 0.04;
          return (
            <group key={sd} position={[0.27 * sd, 0.55, 0]} rotation={[a, 0, 0.08 * sd]}>
              <mesh position={[0, -0.14, 0]} material={M.top}><boxGeometry args={[0.13, 0.28, 0.14]} /></mesh>
              <mesh position={[0, -0.42, 0]} material={M.skin}><boxGeometry args={[0.1, 0.3, 0.1]} /></mesh>
              {phone && sd > 0 && <mesh position={[0, -0.58, 0.03]} material={M.dark}><boxGeometry args={[0.07, 0.13, 0.015]} /></mesh>}
            </group>);
        })}
        {/* tête */}
        <group position={[0, 0.72, 0]} rotation={[phone ? 0.35 : crouch ? 0.3 : 0, look, 0]}>
          <mesh material={M.skin}><boxGeometry args={[0.22, 0.26, 0.23]} /></mesh>
          <mesh position={[0, 0.1, -0.02]} material={M.hair}><boxGeometry args={[0.24, 0.1, 0.26]} /></mesh>
          <mesh position={[0, 0.01, -0.11]} material={M.hair}><boxGeometry args={[0.24, 0.2, 0.05]} /></mesh>
        </group>
      </group>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.45, 8]} /><meshBasicMaterial color="#000" transparent opacity={0.3} depthWrite={false} /></mesh>
    </group>
  );
};

export const Car: React.FC<{ p: [number, number]; rot: number; color: string; van?: boolean }> = ({ p, rot, color, van }) => {
  const body = lam({ color }), glass = lam({ color: '#2a3340' }), tyre = lam({ color: '#151515' });
  const L = van ? 4.8 : 4.0, Hh = van ? 1.7 : 1.4;
  return (
    <group position={[p[0], 0, p[1]]} rotation={[0, rot, 0]}>
      <mesh position={[0, 0.55, 0]} material={body}><boxGeometry args={[1.8, 0.7, L]} /></mesh>
      <mesh position={[0, Hh - 0.25, van ? -0.1 : 0.1]} material={body}><boxGeometry args={[1.7, 0.6, L * (van ? 0.8 : 0.55)]} /></mesh>
      <mesh position={[0, Hh - 0.25, van ? -0.1 : 0.1]} material={glass}><boxGeometry args={[1.74, 0.42, L * (van ? 0.78 : 0.53)]} /></mesh>
      {[[-0.85, -L / 2 + 0.8], [0.85, -L / 2 + 0.8], [-0.85, L / 2 - 0.8], [0.85, L / 2 - 0.8]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.32, z]} rotation={[0, 0, Math.PI / 2]} material={tyre}><cylinderGeometry args={[0.32, 0.32, 0.22, 7]} /></mesh>
      ))}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[2.2, L + 0.4]} /><meshBasicMaterial color="#000" transparent opacity={0.3} depthWrite={false} /></mesh>
    </group>
  );
};

// caméra pilotée à chaque image + résolution interne réduite (pixels visibles)
// ambiance libre (ciel, brouillard, lumières) pour d'autres histoires
export type Mood = { sky: [number, string][]; bg: string; fog?: [string, number, number]; hemi: [string, string, number]; sun: [[number, number, number], number, string] };
export type CamPose = { pos: [number, number, number]; yaw: number; pitch: number; roll?: number; fov?: number; pr?: number };
const Cam: React.FC<{ pose: CamPose }> = ({ pose }) => {
  const { camera, gl } = useThree();
  gl.setPixelRatio(pose.pr ?? LOW);
  const c = camera as THREE.PerspectiveCamera;
  c.position.set(...pose.pos);
  c.rotation.set(pose.pitch, pose.yaw, pose.roll ?? 0, 'YXZ');
  c.fov = pose.fov ?? 72; c.near = 0.1; c.far = 700; c.updateProjectionMatrix();
  return null;
};

export const Scene: React.FC<{ t: number; pose?: CamPose; dawn?: boolean; neon?: boolean; mood?: Mood; children?: React.ReactNode }> = ({ t, pose, dawn = false, neon = false, mood, children }) => {
  const m = useMemo(() => ({
    gravel: lam({ map: tex(32, 32, noise([178, 176, 170], 60), [140, 140], 3) }),
    sand: lam({ map: tex(32, 32, noise([196, 168, 128], 40), [6, 40], 5) }),
    grass: lam({ map: tex(32, 32, noise([96, 122, 58], 45), [30, 30], 7) }),
    bark: lam({ map: tex(8, 16, noise([112, 84, 62], 50, 16), [1, 3], 9) }),
    leaf: lam({ map: tex(16, 16, noise([62, 96, 44], 50, 16), [1, 1], 11) }),
    leaf2: lam({ map: tex(16, 16, noise([48, 82, 38], 45, 16), [1, 1], 13) }),
    yellow: lam({ map: tex(160, 48, facade('#e7cf95', '#6f6a60', 6, 20, 'yellow'), [1, 1], 15) }),
    pink: lam({ map: tex(64, 40, facade('#d9a6a0', '#5d5550', 5, 8, 'pink'), [1, 1], 17) }),
    beige: lam({ map: tex(64, 40, facade('#e2d2b6', '#5d5550', 5, 8, 'pink'), [1, 1], 19) }),
    roof: lam({ color: '#b9b2a6' }),
    sky: new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, map: (() => { const t = tex(4, 64, (c) => { const g = c.createLinearGradient(0, 0, 0, 64);
      if (mood) { for (const [o, col] of mood.sky) g.addColorStop(o, col); }
      else if (neon) { g.addColorStop(0, '#12062e'); g.addColorStop(0.28, '#3b1260'); g.addColorStop(0.4, '#8a2a86'); g.addColorStop(0.46, '#ff4f8b'); g.addColorStop(0.5, '#ff9e5e'); g.addColorStop(0.53, '#ffcf7a'); g.addColorStop(1, '#3a1a4a'); }
      else if (dawn) { g.addColorStop(0, '#16224a'); g.addColorStop(0.3, '#3d4a86'); g.addColorStop(0.42, '#9a7aa8'); g.addColorStop(0.49, '#f2955a'); g.addColorStop(0.52, '#f7b276'); g.addColorStop(1, '#5a4a5c'); }
      else { g.addColorStop(0, '#5f97d6'); g.addColorStop(0.45, '#8fbbe4'); g.addColorStop(0.5, '#cfdfe8'); g.addColorStop(1, '#cfdfe8'); }
      c.fillStyle = g; c.fillRect(0, 0, 4, 64); }); t.magFilter = THREE.LinearFilter; return t; })() }),
    white: lam({ map: tex(48, 40, facade('#eeeeea', '#4d5866', 5, 6, 'pink'), [1, 1], 25) }),
    stone: lam({ map: tex(16, 16, noise([150, 128, 104], 60, 16), [8, 1], 27) }),
    school: lam({ map: tex(96, 16, facade('#e9e4d8', '#55606b', 2, 12, 'pink'), [1, 1], 29) }),
    asphalt: lam({ map: tex(32, 32, noise([70, 72, 76], 25), [3, 30], 31) }),
    plank: lam({ map: tex(16, 16, (c, r) => { for (let x = 0; x < 16; x++) { const k = 140 + (r() - 0.5) * 40; c.fillStyle = `rgb(${k},${k * 0.78},${k * 0.58})`; c.fillRect(x, 0, 1, 16); } }, [12, 1], 33) }),
    glow: (() => { const t = tex(32, 32, (c) => { const g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); }); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; return t; })(),
    house: lam({ map: tex(24, 16, facade('#e6dcc6', '#5b5f63', 2, 3, 'pink'), [1, 1], 35) }),
    tile: lam({ map: tex(16, 16, noise([168, 96, 70], 40, 16), [2, 2], 37) }),
    binwood: lam({ map: tex(16, 8, (c, r) => { for (let x = 0; x < 16; x++) { const k = 70 + (r() - 0.5) * 20; c.fillStyle = `rgb(${k},${k * 0.72},${k * 0.55})`; c.fillRect(x, 0, 1, 8); } }, [4, 1], 39) }),
    bin: lam({ color: '#2b3a2e' }),
    rack: lam({ color: '#b8262c' }),
    lampHead: new THREE.MeshBasicMaterial({ color: dawn ? '#ffd9a0' : '#cfcfcf' }),
    fence: lam({ color: '#8a6a48' }),
    metal: lam({ color: '#4a4c50' }),
    shrub: lam({ map: tex(16, 16, noise([70, 110, 50], 50, 16), [1, 1], 21) }),
    oleander: lam({ map: tex(16, 16, (c, r) => { noise([70, 105, 50], 40, 16)(c, r); for (let i = 0; i < 40; i++) { c.fillStyle = r() < 0.5 ? '#e0607e' : '#f08aa0'; c.fillRect(Math.floor(r() * 16), Math.floor(r() * 16), 1, 1); } }, [1, 1], 23) }),
  }), [dawn, neon, mood]);
  // axe de l'allée (vers le nord-est)
  const d = [Math.sin(0.87), -Math.cos(0.87)], pp = [Math.cos(0.87), Math.sin(0.87)];
  const A = (s: number, o: number): [number, number] => [d[0] * s + pp[0] * o, d[1] * s + pp[1] * o];
  const alleyAng = Math.atan2(d[0], d[1]);
  const pines: [number, number][] = [];
  for (let s = 7; s < 90; s += 7) { pines.push(A(s, -5.2)); pines.push(A(s + 2.5, 5.2)); }
  // caméra : même panoramique que l'enregistrement (est -> nord, un peu au-delà)
  const yaw = interpolate(t, [0, PS2_DUR], [-Math.PI / 2 - 0.12, 0.42], { easing: Easing.inOut(Easing.sin) });
  return (
    <>
      {mood ? <>
        <color attach="background" args={[mood.bg]} />
        {mood.fog && <fog attach="fog" args={mood.fog} />}
        <hemisphereLight args={mood.hemi} />
        <directionalLight position={mood.sun[0]} intensity={mood.sun[1]} color={mood.sun[2]} />
      </> : <>
      <color attach="background" args={[neon ? '#2a0f3a' : dawn ? '#3d3550' : '#9cc4e6']} />
      {!dawn && !neon && <fog attach="fog" args={['#c9d9e2', 25, 95]} />}
      {neon && <fog attach="fog" args={['#8a3a7a', 70, 420]} />}
      <hemisphereLight args={neon ? ['#c98cff', '#3a1838', 1.25] : dawn ? ['#a3a8d8', '#5a4a40', 1.35] : ['#dfeaf5', '#8a7f66', 1.15]} />
      <directionalLight position={neon ? [-45, 18, -120] : dawn ? [A(60, 0)[0], 10, A(60, 0)[1]] : [30, 40, 18]} intensity={neon ? 1.9 : dawn ? 1.1 : 1.6} color={neon ? '#ff9a6a' : dawn ? '#ffb27a' : '#fff2d8'} />
      </>}
      <Cam pose={pose ?? { pos: [0, 2.1, 0], yaw, pitch: 0.02 }} />
      {children}
      {/* lampadaires le long de l'allée */}
      {[0, 1, 2, 3, 4, 5, 6].map((i) => { const side = i % 2 ? 3.4 : -3.4; const q = A(9 + i * 11, side); return (
        <group key={'l' + i} position={[q[0], 0, q[1]]}>
          <mesh position={[0, 2.1, 0]} material={m.metal}><cylinderGeometry args={[0.06, 0.09, 4.2, 6]} /></mesh>
          <mesh position={[0, 4.35, 0]} material={m.metal}><cylinderGeometry args={[0.28, 0.12, 0.22, 6]} /></mesh>
          <mesh position={[0, 4.18, 0]} material={m.lampHead}><cylinderGeometry args={[0.2, 0.16, 0.16, 6]} /></mesh>
          {dawn && <>
            <sprite position={[0, 4.15, 0]} scale={[2.6, 2.6, 1]}><spriteMaterial map={m.glow} color="#ffc98a" transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></sprite>
            <mesh position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[4.5, 16]} /><meshBasicMaterial map={m.glow} color="#ffb060" transparent opacity={0.75} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
          </>}
        </group>); })}
      {/* bancs dans l'allée */}
      {[[14, -4.2], [30, 4.2], [47, -4.2]].map(([s2, o], i) => { const q = A(s2, o); return (
        <group key={'bn' + i} position={[q[0], 0, q[1]]} rotation={[0, alleyAng + (o > 0 ? Math.PI / 2 : -Math.PI / 2), 0]}>
          <mesh position={[0, 0.45, 0]} material={m.plank}><boxGeometry args={[1.8, 0.08, 0.45]} /></mesh>
          <mesh position={[0, 0.75, -0.2]} material={m.plank}><boxGeometry args={[1.8, 0.4, 0.06]} /></mesh>
          {[-0.8, 0.8].map((x) => <mesh key={x} position={[x, 0.22, 0]} material={m.metal}><boxGeometry args={[0.06, 0.45, 0.4]} /></mesh>)}
        </group>); })}
      {/* petite rue à l'ouest, immeuble blanc moderne, barrière */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-13, 0.04, -30]} material={m.asphalt}><planeGeometry args={[6, 58]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[-13, 0.05, -62]} material={m.asphalt}><planeGeometry args={[8, 220]} /></mesh>
      {Array.from({ length: 22 }, (_, i) => <mesh key={'lm' + i} rotation={[-Math.PI / 2, 0, 0]} position={[-120 + i * 10, 0.07, -62]}><planeGeometry args={[4, 0.15]} /><meshBasicMaterial color="#d9d9d0" /></mesh>)}
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[-13, 0.06, -67]} material={m.gravel}><planeGeometry args={[2, 220]} /></mesh>
      {[-44, -30, -6, 6, 20].map((x, i) => (
        <group key={'h' + i} position={[x, 0, -73]}>
          <mesh position={[0, 3.5, 0]} material={m.house}><boxGeometry args={[11, 7, 8]} /></mesh>
          <mesh position={[0, 7.0, 0]} rotation={[Math.PI / 4, 0, 0]} material={m.tile}><boxGeometry args={[11.6, 6, 6]} /></mesh>
        </group>))}
      <Traffic t={t} dawn={dawn} />
      {/* devant le local poubelles : les gens de la photo, range-vélos rouge, vélo */}
      <group position={[-8.3, 0, -15.0]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 0.85, 0]} material={m.binwood}><boxGeometry args={[6, 1.7, 1.6]} /></mesh>
        <mesh position={[0, 1.72, 0]} material={m.metal}><boxGeometry args={[6.1, 0.06, 1.7]} /></mesh>
        <mesh position={[1.6, 0.65, 0.95]} material={m.bin}><boxGeometry args={[0.9, 1.3, 0.3]} /></mesh>
      </group>
      {[0, 1, 2].map((i) => (
        <group key={'rk' + i} position={[-7.0, 0, -12.2 + i * 0.55]} rotation={[0, Math.PI / 2, 0]}>
          {[-0.25, 0.25].map((x) => <mesh key={x} position={[x, 0.45, 0]} material={m.rack}><cylinderGeometry args={[0.03, 0.03, 0.9, 5]} /></mesh>)}
          <mesh position={[0, 0.9, 0]} rotation={[0, 0, Math.PI / 2]} material={m.rack}><cylinderGeometry args={[0.03, 0.03, 0.5, 5]} /></mesh>
        </group>))}
      <group position={[-6.6, 0, -12.6]} rotation={[0, 0, 0]}>
        {[-0.5, 0.5].map((x) => <mesh key={x} position={[x, 0.33, 0]} rotation={[0, Math.PI / 2, 0]} material={m.metal}><torusGeometry args={[0.3, 0.025, 4, 10]} /></mesh>)}
        <mesh position={[0, 0.55, 0]} rotation={[0, 0, 0.3]} material={m.rack}><boxGeometry args={[0.95, 0.05, 0.05]} /></mesh>
      </group>
      <Person p={[-7.2, -10.2]} rot={0.9} t={t} top="#111114" bottom="#18181c" h={1.8} seed={1} phone />
      <Person p={[-6.1, -12.0]} rot={-1.9} t={t} top="#b8323a" bottom="#2d3a55" skin="#c48d68" h={1.65} crouch seed={2} hair="#3a2318" />
      <Person p={[-5.5, -11.2]} rot={-1.4} t={t} top="#e8e8ec" bottom="#3a5f9a" skin="#c9946e" h={1.2} seed={3} />
      <Car p={[-14.6, -16.5]} rot={0} color="#18191d" />
      <mesh position={[-22, 7, -14]} material={m.white}><boxGeometry args={[11, 14, 22]} /></mesh>
      <mesh position={[-22, 0.9, -14]} material={m.stone}><boxGeometry args={[11.2, 1.8, 22.2]} /></mesh>
      <mesh position={[-13, 0.9, -2.5]} material={m.metal}><boxGeometry args={[0.3, 1.0, 0.3]} /></mesh>
      <mesh position={[-11.4, 1.0, -2.5]}><boxGeometry args={[3.2, 0.1, 0.1]} /><meshLambertMaterial color="#d23a3a" /></mesh>
      <Car p={[-14.2, -12]} rot={0} color="#5e6470" />
      <Car p={[-14.2, -22]} rot={0} color="#2d6db5" />
      {/* école au sud avec palissade */}
      <mesh position={[4, 4, 24]} material={m.school}><boxGeometry args={[40, 8, 12]} /></mesh>
      <mesh position={[4, 0.9, 16]} material={m.plank}><boxGeometry args={[34, 1.8, 0.15]} /></mesh>
      {/* sol : place en gravier, allée en sable, pelouse au nord */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={m.gravel}><planeGeometry args={[1400, 1400]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, alleyAng]} position={[A(50, 0)[0], 0.04, A(50, 0)[1]]} material={m.sand}><planeGeometry args={[9, 92]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, -26]} material={m.grass}><planeGeometry args={[17, 26]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[3.6, 0.06, 1.6]}><planeGeometry args={[3, 3]} /><meshLambertMaterial color="#a8865e" /></mesh>
      {/* pins parasols */}
      {pines.map((p, i) => <Pine key={i} p={p} seed={i + 1} h={6.5 + (i % 3)} m={m} />)}
      <Pine p={[3.6, 1.6]} h={7.5} lean={0.08} seed={77} m={m} />
      {[[-2, -16], [6, -24], [-6, -21], [-22, -30], [4, -34]].map((p, i) => <Pine key={'n' + i} p={p as [number, number]} h={8 + i % 2} seed={40 + i} m={m} />)}
      {/* potelets à l'entrée de l'allée + le long de la pelouse */}
      {[-4, -2.4, -0.8, 0.8, 2.4, 4].map((o, i) => { const q = A(5, o); return <mesh key={'b' + i} position={[q[0], 0.45, q[1]]} material={m.metal}><cylinderGeometry args={[0.07, 0.07, 0.9, 6]} /></mesh>; })}
      {[-9, -7, -5, -3, -1].map((x, i) => <mesh key={'c' + i} position={[x, 0.45, -8]} material={m.metal}><cylinderGeometry args={[0.07, 0.07, 0.9, 6]} /></mesh>)}
      {/* panneau stationnement interdit */}
      {(() => { const q = A(6.2, 0); return (
        <group position={[q[0], 0, q[1]]} rotation={[0, alleyAng + Math.PI, 0]}>
          <mesh position={[0, 1.2, 0]} material={m.metal}><cylinderGeometry args={[0.04, 0.04, 2.4, 5]} /></mesh>
          <mesh position={[0, 2.35, 0.03]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.32, 0.32, 0.03, 10]} /><meshLambertMaterial color="#c8262c" /></mesh>
          <mesh position={[0, 2.35, 0.05]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.24, 0.24, 0.03, 10]} /><meshLambertMaterial color="#2357a8" /></mesh>
        </group>); })()}
      {/* palissade + voitures garées à droite de l'allée */}
      {Array.from({ length: 12 }, (_, i) => { const q = A(3 + i * 2.2, 7); return (
        <group key={'f' + i} position={[q[0], 0, q[1]]} rotation={[0, alleyAng, 0]}>
          <mesh position={[0, 0.5, 0]} material={m.fence}><boxGeometry args={[0.12, 1.0, 0.12]} /></mesh>
          <mesh position={[0, 0.8, 1.1]} material={m.fence}><boxGeometry args={[0.08, 0.1, 2.2]} /></mesh>
          <mesh position={[0, 0.45, 1.1]} material={m.fence}><boxGeometry args={[0.08, 0.1, 2.2]} /></mesh>
        </group>); })}
      {['#d9dbe0', '#2b2e36', '#b9bcc2', '#8a1f2a', '#e8e8e8', '#3d4c63'].map((c, i) => <Car key={'car' + i} p={A(4 + i * 4.2, 10)} rot={alleyAng + Math.PI / 2} color={c} />)}
      {!neon && <Car p={[-6.2, -6.4]} rot={-1.25} color="#7d1d2c" van />}
      {/* immeubles */}
      {(() => { const q = A(30, 30); return <mesh position={[q[0], 7.5, q[1]]} rotation={[0, alleyAng - Math.PI / 2, 0]} material={m.pink}><boxGeometry args={[30, 15, 12]} /></mesh>; })()}
      {(() => { const q = A(48, 24); return <mesh position={[q[0], 7.5, q[1]]} rotation={[0, alleyAng - Math.PI / 2, 0]} material={m.beige}><boxGeometry args={[24, 15, 12]} /></mesh>; })()}
      <mesh position={[22, 9, -44]} material={m.yellow}><boxGeometry args={[62, 18, 14]} /></mesh>
      <mesh position={[22, 18.2, -44]} material={m.roof}><boxGeometry args={[63, 0.6, 15]} /></mesh>
      {/* fond de l'allée et côté gauche : immeubles dans la brume */}
      {(() => { const q = A(98, 0); return <mesh position={[q[0], 8, q[1]]} rotation={[0, alleyAng, 0]} material={m.beige}><boxGeometry args={[34, 16, 12]} /></mesh>; })()}
      {(() => { const q = A(55, -26); return <mesh position={[q[0], 9, q[1]]} rotation={[0, alleyAng - Math.PI / 2, 0]} material={m.beige}><boxGeometry args={[40, 18, 12]} /></mesh>; })()}
      {/* ciel en dégradé */}
      <mesh material={m.sky}><sphereGeometry args={[600, 16, 8]} /></mesh>
      {/* arbustes, laurier-rose près du van */}
      {[[3.5, -14, 1.4], [-1, -29, 1.3], [5, -19, 1.2], [-25, -18, 1.8]].map(([x, z, s], i) => <mesh key={'s' + i} position={[x, s, z]} scale={[s, s * 1.2, s]} material={m.shrub}><icosahedronGeometry args={[1, 0]} /></mesh>)}
      {!neon && <mesh position={[-7.5, 1.3, -9]} scale={[1.8, 1.5, 1.8]} material={m.oleander}><icosahedronGeometry args={[1, 0]} /></mesh>}
    </>
  );
};

export const PS2Rue: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / PS2_FPS;
  return (
    <AbsoluteFill style={{ backgroundColor: '#000', flexDirection: 'row' }}>
      <div style={{ width: PW, height: PH, overflow: 'hidden', position: 'relative' }}>
        <OffthreadVideo src={staticFile('rue1.mp4')} muted style={{ width: PW, height: PH, objectFit: 'cover' }} />
        <div style={{ position: 'absolute', top: 18, left: 0, right: 0, textAlign: 'center', color: '#fff', fontFamily: 'Inter, sans-serif', fontWeight: 800, fontSize: 30, textShadow: '0 2px 6px #000' }}>RÉEL</div>
      </div>
      <div style={{ width: PW, height: PH, overflow: 'hidden', position: 'relative' }}>
        <ThreeCanvas width={PW} height={PH} gl={{ antialias: false }} style={{ imageRendering: 'pixelated' }}>
          <Scene t={t} />
        </ThreeCanvas>
        {/* léger tramage / scanlines façon sortie télé */}
        <div style={{ position: 'absolute', inset: 0, backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.10) 0 1px, transparent 1px 4px)' }} />
        <div style={{ position: 'absolute', top: 18, left: 0, right: 0, textAlign: 'center', color: '#ffe066', fontFamily: 'Inter, sans-serif', fontWeight: 800, fontSize: 30, textShadow: '0 2px 6px #000' }}>STYLE PS2</div>
      </div>
    </AbsoluteFill>
  );
};
