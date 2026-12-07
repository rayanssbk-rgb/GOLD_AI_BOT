// Séquences 3D de l'histoire, toutes dans le quartier (même rendu que les plans de marche PS2) :
//  - « ciel »    : depuis la place, la caméra lève les yeux vers l'aube (nuages éclairés, lune, dernières étoiles)
//  - « voiture » : la voiture bleu glace dans la petite rue (phares, roulage, roue, accélération vers la route)
//  - « reve »    : depuis l'allée, la caméra monte vers le ciel étoilé (lune, étoile filante, oiseaux)
import React, { useMemo } from 'react';
import { AbsoluteFill, interpolate, Easing, useCurrentFrame } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Scene, CamPose } from './PS2Rue';
import { GTRouge, gtMats } from './GTRouge';

export const Q_FPS = 30;
export const Q_DUR = { ciel: 4.5, voiture: 5.45, reve: 5.6 } as const;
type ShotName = keyof typeof Q_DUR;
const W = 1080, H = 1920;
const sm = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
const MOON_DIR = new THREE.Vector3(Math.sin(0.66) * 0.707, 0.707, -Math.cos(0.66) * 0.707);

// ---------- ciel de l'aube ----------
function crescentTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  c.fillStyle = 'rgba(190,200,230,0.16)'; c.beginPath(); c.arc(64, 64, 40, 0, Math.PI * 2); c.fill();     // lumière cendrée
  c.save(); c.beginPath(); c.arc(64, 64, 40, 0, Math.PI * 2); c.clip();
  c.fillStyle = '#fff6e6'; c.beginPath(); c.arc(64, 64, 40, 0, Math.PI * 2); c.fill();
  c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(64, 50, 40, 0, Math.PI * 2); c.fill();  // croissant tourné vers le bas (soleil)
  c.restore();
  const g = c.createRadialGradient(64, 64, 36, 64, 64, 64); g.addColorStop(0, 'rgba(255,240,220,0.25)'); g.addColorStop(1, 'rgba(255,240,220,0)');
  c.globalCompositeOperation = 'destination-over'; c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const Sky: React.FC<{ t: number; shooting?: number; birds?: number }> = ({ t, shooting = -1, birds = -1 }) => {
  const moon = useMemo(() => crescentTex(), []);
  const stars = useMemo(() => {
    const g = new THREE.BufferGeometry(); const p: number[] = []; const col: number[] = [];
    let s = 3; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 900; i++) {
      const az = r() * Math.PI * 2, el = Math.asin(0.3 + 0.7 * r());
      p.push(Math.cos(el) * Math.sin(az) * 520, Math.sin(el) * 520, -Math.cos(el) * Math.cos(az) * 520);
      const b = (0.35 + 0.65 * r() ** 3) * Math.min(1, (el - 0.3) / 0.6);              // s'éteignent vers l'horizon
      col.push(b, b, b * 1.05);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  }, []);
  const clouds = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number]; geo: THREE.BufferGeometry }[] = [];
    let s = 9; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 34; i++) {
      const az = -1.6 + r() * 2.4, el = 0.1 + r() * 0.22, d = 210 + r() * 60;
      const geo = new THREE.IcosahedronGeometry(1, 1).toNonIndexed(); geo.computeVertexNormals();
      const n = geo.attributes.normal, c: number[] = [];
      for (let k = 0; k < n.count; k++) {
        const up = n.getY(k);                                                          // dessous éclairé (orange/rose), dessus violet
        const a = new THREE.Color('#ff8a4c').lerp(new THREE.Color('#ff6f91'), r() * 0.5), b = new THREE.Color('#4a3d73');
        const col = a.clone().lerp(b, Math.min(1, Math.max(0, (up + 0.35) / 1.1)));
        c.push(col.r, col.g, col.b);
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      out.push({ p: [Math.cos(el) * Math.sin(az) * d, Math.sin(el) * d, -Math.cos(el) * Math.cos(az) * d], s: [22 + r() * 26, 6 + r() * 6, 14 + r() * 14], geo });
    }
    return out;
  }, []);
  const mp = MOON_DIR.clone().multiplyScalar(300);
  return (
    <>
      <points geometry={stars}><pointsMaterial size={1.6} sizeAttenuation={false} vertexColors transparent opacity={0.9} fog={false} /></points>
      <sprite position={mp.toArray()} scale={[34, 34, 1]}><spriteMaterial map={moon} transparent fog={false} depthWrite={false} /></sprite>
      {clouds.map((c, i) => (
        <mesh key={i} geometry={c.geo} position={[c.p[0] + Math.sin(t * 0.05 + i) * 2, c.p[1], c.p[2]]} scale={c.s} rotation={[0, i, 0]}>
          <meshBasicMaterial vertexColors fog={false} />
        </mesh>
      ))}
      {shooting >= 0 && shooting < 0.9 && (() => {
        const k = shooting / 0.9;
        const a = new THREE.Vector3(-120, 330, -260), b = new THREE.Vector3(60, 250, -330);
        const head = a.clone().lerp(b, k), tail = a.clone().lerp(b, Math.max(0, k - 0.35));
        const mid = head.clone().add(tail).multiplyScalar(0.5), len = head.distanceTo(tail);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), head.clone().sub(tail).normalize());
        return <mesh position={mid.toArray()} quaternion={q}><boxGeometry args={[len, 0.9, 0.9]} /><meshBasicMaterial color={new THREE.Color('#ffffff').multiplyScalar(2)} transparent opacity={Math.sin(Math.PI * k)} fog={false} /></mesh>;
      })()}
      {birds >= 0 && Array.from({ length: 9 }, (_, i) => {
        const flap = Math.sin(birds * 9 + i * 1.3) * 0.5;
        const base = new THREE.Vector3(60 - birds * 9 + (i % 3) * 4 - i * 2.2, 70 + i * 1.6 + Math.sin(i) * 2, -95 - i * 1.5);
        return (
          <group key={i} position={base.toArray()} rotation={[0, -0.7, 0]}>
            {[-1, 1].map((sd) => <mesh key={sd} position={[0.7 * sd, 0, 0]} rotation={[0, 0, sd * flap]}><boxGeometry args={[1.4, 0.12, 0.3]} /><meshBasicMaterial color="#141018" fog={false} /></mesh>)}
          </group>
        );
      })}
    </>
  );
};

// ---------- environnement de reflets pour la voiture (aube) ----------
function dawnEnv(gl: THREE.WebGLRenderer) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#1d2a5a'); g.addColorStop(0.42, '#8a7ab0'); g.addColorStop(0.5, '#ffb07a'); g.addColorStop(0.55, '#5a4a52'); g.addColorStop(1, '#1a1716');
  c.fillStyle = g; c.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 12; i++) { c.fillStyle = '#ffd9a0'; c.fillRect((i * 43) % 512, 132, 4, 3); }
  const t = new THREE.CanvasTexture(cv); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.PMREMGenerator(gl).fromEquirectangular(t).texture;
}

// ---------- plans ----------
const AL = 0.87, D = [Math.sin(AL), -Math.cos(AL)], PP = [Math.cos(AL), Math.sin(AL)];
function shot(name: ShotName, t: number): { pose: CamPose; car?: { x: number; z: number; rot: number; spin: number; lights: number } } {
  if (name === 'ciel') {
    const k = sm(t / Q_DUR.ciel);
    return { pose: { pos: [-6.5, 1.72, 1.5], yaw: 0.3 - 0.88 * k, pitch: 0.05 + 0.73 * k, fov: 70 } };
  }
  if (name === 'reve') {
    const k = sm(t / Q_DUR.reve);
    const s = 14 + 1.2 * t;
    return { pose: { pos: [D[0] * s + PP[0] * 1.7, 1.72, D[1] * s + PP[1] * 1.7], yaw: -AL + 0.18 * k, pitch: 0.02 + 0.9 * k, fov: 70 } };
  }
  // voiture : 4 plans
  const cuts = [0, 1.35, 2.85, 4.2];
  const i = cuts.filter((c) => t >= c).length - 1, lt = t - cuts[i];
  if (i === 0) {   // garée à l'entrée de la petite rue, face à nous : les phares s'allument
    const lights = sm((lt - 0.35) / 0.25) * (lt > 0.55 && lt < 0.62 ? 0.4 : 1);
    return { pose: { pos: [-10.4 - lt * 0.15, 0.7, -3.4 - lt * 0.4], yaw: 0.18, pitch: -0.04, fov: 46 }, car: { x: -11.4, z: -9.5, rot: -Math.PI / 2, spin: 0, lights } };
  }
  if (i === 1) {   // elle remonte la petite rue, travelling latéral bas
    const z = -2.5 - lt * 3.2;
    return { pose: { pos: [-15.9, 0.55, z + 0.4], yaw: -Math.PI / 2 + 0.12, pitch: 0.06, fov: 66 }, car: { x: -11.4, z, rot: Math.PI / 2, spin: (lt * 3.2) / 0.36, lights: 1 } };
  }
  if (i === 2) {   // gros plan sur la roue avant
    const z = -7.5 - lt * 1.8;
    return { pose: { pos: [-11.4 - 0.82 - 2.0, 0.5, z - 1.48], yaw: -Math.PI / 2, pitch: -0.02, fov: 40 }, car: { x: -11.4, z, rot: Math.PI / 2, spin: (lt * 1.8) / 0.36 + 9, lights: 1 } };
  }
  // accélération vers la route du fond (vue arrière)
  const z = -10 - 3 * lt - 9 * lt * lt;
  return { pose: { pos: [-11.6, 0.95, -4.5 - lt * 2], yaw: 0, pitch: 0.0, fov: 50, roll: 0.01 * Math.sin(lt * 40) }, car: { x: -11.4, z, rot: Math.PI / 2, spin: (3 * lt + 9 * lt * lt) / 0.36, lights: 1 } };
}

const CarInQuartier: React.FC<{ c: { x: number; z: number; rot: number; spin: number; lights: number } }> = ({ c }) => {
  const { gl, scene } = useThree();
  const env = useMemo(() => dawnEnv(gl), [gl]);
  scene.environment = env;
  const m = useMemo(() => gtMats(), []);
  return (
    <group position={[c.x, 0, c.z]} rotation={[0, c.rot, 0]}>
      <GTRouge m={m} spin={c.spin} lights={c.lights} />
      <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[5.4, 2.3]} /><meshBasicMaterial color="#000" transparent opacity={0.45} depthWrite={false} /></mesh>
      {/* halo des phares au sol */}
      {c.lights > 0.05 && <mesh position={[4.2, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[2.6, 20]} /><meshBasicMaterial color="#fff2d0" transparent opacity={0.22 * c.lights} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>}
    </group>
  );
};

export const Quartier3D: React.FC<{ shot: ShotName }> = ({ shot: name }) => {
  const frame = useCurrentFrame();
  const t = frame / Q_FPS;
  const s = shot(name, t);
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <ThreeCanvas width={W} height={H} gl={{ antialias: false }} style={{ imageRendering: 'pixelated' }}>
        <Scene t={t + (name === 'voiture' ? 2 : 0)} pose={s.pose} dawn>
          <Sky t={t} shooting={name === 'reve' ? t - 2.2 : -1} birds={name === 'reve' ? t : name === 'ciel' ? t * 0.6 : -1} />
          {s.car && <CarInQuartier c={s.car} />}
        </Scene>
      </ThreeCanvas>
      <AbsoluteFill style={{ backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.10) 0 1px, transparent 1px 4px)' }} />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.45) 100%)' }} />
    </AbsoluteFill>
  );
};
export const QuartierCiel: React.FC = () => <Quartier3D shot="ciel" />;
export const QuartierVoiture: React.FC = () => <Quartier3D shot="voiture" />;
export const QuartierReve: React.FC = () => <Quartier3D shot="reve" />;
void interpolate; void Easing;
