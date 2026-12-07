// Pub voiture originale « BLEU GLACE » : coupé de sport inventé (aucune marque), ville de nuit, sol mouillé,
// plans rapides calés sur un tempo de 128 BPM, gros mots-clés. Tout est modélisé ici en Three.js.
import React, { useMemo } from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, Easing } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette, Noise, ChromaticAberration } from '@react-three/postprocessing';
import * as THREE from 'three';

export const PB_FPS = 30;
export const PB_DUR = 12;
const W = 1080, H = 1920;
export const BEAT = 60 / 128;
// coupes sur les temps : 0 | 4 | 7 | 10 | 13 | 17 | 21 temps
export const CUTS = [0, 4, 7, 10, 13, 17, 21].map((b) => b * BEAT);

const BLUE = '#8fd3ff';
const PAINT = '#4fb4ff';
// galbe : la caisse se resserre vers le toit et vers les extrémités (vue de dessus arrondie)
function sculpt(g: THREE.BufferGeometry) {
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const top = Math.min(1, Math.max(0, (y - 0.55) / 0.75));
    const ends = Math.pow(Math.min(1, Math.abs(x) / 2.45), 3);
    p.setZ(i, z * (1 - 0.13 * top) * (1 - 0.2 * ends));
    p.setY(i, y - 0.04 * ends * (y > 0.5 ? 1 : 0));
  }
  g.computeVertexNormals();
  return g;
}
const sm = (x: number) => x * x * (3 - 2 * x);
const cl = (x: number) => Math.min(1, Math.max(0, x));

// ---------- environnement néon (pour les reflets) ----------
function neonEnv(gl: THREE.WebGLRenderer) {
  const cv = document.createElement('canvas');
  cv.width = 1024; cv.height = 512;
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#05060c'); g.addColorStop(0.45, '#0b1020'); g.addColorStop(0.55, '#121522'); g.addColorStop(1, '#020203');
  c.fillStyle = g; c.fillRect(0, 0, 1024, 512);
  const strip = (x: number, y: number, w: number, h: number, col: string, blur = 18) => {
    c.shadowColor = col; c.shadowBlur = blur; c.fillStyle = col; c.fillRect(x, y, w, h);
  };
  // grands panneaux lumineux au plafond (reflets longs sur la carrosserie)
  strip(120, 40, 300, 26, '#e8f6ff', 40); strip(560, 30, 340, 22, '#dff2ff', 40); strip(300, 110, 420, 14, '#ffffff', 30);
  // néons de la ville à l'horizon
  const cols = ['#ff2fa3', '#29e0ff', '#8a5cff', '#ff9a2f', '#2fffb2', '#ff2f5a'];
  for (let i = 0; i < 26; i++) strip((i * 41 + (i % 3) * 13) % 1024, 220 + (i % 5) * 12, 18 + (i % 4) * 22, 6 + (i % 3) * 4, cols[i % cols.length], 22);
  for (let i = 0; i < 60; i++) { c.shadowBlur = 0; c.fillStyle = `rgba(255,${200 + (i % 50)},${150 + (i % 100)},0.5)`; c.fillRect((i * 97) % 1024, 180 + (i * 37) % 60, 3, 4); }
  const tex = new THREE.CanvasTexture(cv);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pm = new THREE.PMREMGenerator(gl);
  const rt = pm.fromEquirectangular(tex);
  return rt.texture;
}

// ---------- la voiture (coupé original) ----------
function bodyShape() {
  const s = new THREE.Shape();
  s.moveTo(2.18, 0.26);
  s.quadraticCurveTo(2.42, 0.28, 2.40, 0.48);          // museau
  s.quadraticCurveTo(2.36, 0.62, 2.10, 0.66);          // capot avant
  s.quadraticCurveTo(1.40, 0.78, 0.86, 0.84);          // capot
  s.lineTo(-1.30, 0.88);                                // ceinture de caisse
  s.quadraticCurveTo(-2.05, 0.90, -2.30, 0.86);        // coffre
  s.lineTo(-2.36, 0.80);                                // becquet
  s.quadraticCurveTo(-2.42, 0.55, -2.26, 0.30);        // arrière
  s.lineTo(-1.92, 0.26);
  s.absarc(-1.45, 0.36, 0.47, 0, Math.PI, false);     // passage de roue arrière
  s.lineTo(0.95, 0.24);
  s.absarc(1.42, 0.36, 0.47, Math.PI, 0, true);       // passage de roue avant (sens inverse)
  s.lineTo(2.18, 0.26);
  return s;
}
function cabinShape() {
  const s = new THREE.Shape();
  s.moveTo(0.80, 0.80);
  s.quadraticCurveTo(0.35, 1.05, 0.02, 1.20);          // pare-brise
  s.quadraticCurveTo(-0.45, 1.26, -0.85, 1.19);        // toit
  s.quadraticCurveTo(-1.45, 1.05, -1.95, 0.88);        // lunette fastback
  s.lineTo(0.80, 0.80);
  return s;
}

const Wheel: React.FC<{ x: number; z: number; spin: number; m: Record<string, THREE.Material> }> = ({ x, z, spin, m }) => (
  <group position={[x, 0.36, z]} rotation={[0, 0, -spin]}>
    <mesh rotation={[Math.PI / 2, 0, 0]} material={m.tyre}><cylinderGeometry args={[0.36, 0.36, 0.27, 40]} /></mesh>
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, z > 0 ? 0.14 : -0.14]} material={m.rim}><cylinderGeometry args={[0.27, 0.27, 0.02, 40]} /></mesh>
    {Array.from({ length: 10 }, (_, i) => (
      <mesh key={i} position={[0, 0, z > 0 ? 0.152 : -0.152]} rotation={[0, 0, (i / 10) * Math.PI * 2]} material={m.chrome}>
        <boxGeometry args={[0.04, 0.5, 0.02]} />
      </mesh>
    ))}
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, z > 0 ? 0.16 : -0.16]} material={m.chrome}><cylinderGeometry args={[0.055, 0.055, 0.02, 16]} /></mesh>
    <mesh position={[0, 0, z > 0 ? 0.15 : -0.15]} material={m.chrome}><torusGeometry args={[0.265, 0.014, 8, 48]} /></mesh>
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, z > 0 ? 0.09 : -0.09]} material={m.disc}><cylinderGeometry args={[0.22, 0.22, 0.02, 40]} /></mesh>
    {/* étrier de frein (ne tourne pas avec la roue : on compense) */}
    <group rotation={[0, 0, spin]}><mesh position={[0.17, 0.1, z > 0 ? 0.1 : -0.1]} material={m.caliper}><boxGeometry args={[0.12, 0.2, 0.06]} /></mesh></group>
  </group>
);

export const Car: React.FC<{ m: Record<string, THREE.Material>; spin: number; lights: number }> = ({ m, spin, lights }) => {
  const body = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(bodyShape(), { depth: 1.72, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.1, bevelSegments: 10, curveSegments: 28 });
    g.translate(0, 0, -0.86);
    return sculpt(g);
  }, []);
  const cabin = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(cabinShape(), { depth: 1.22, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.08, bevelSegments: 10, curveSegments: 24 });
    g.translate(0, 0, -0.61);
    return sculpt(g);
  }, []);
  const hl = (m.headlight as THREE.MeshBasicMaterial);
  hl.color.setRGB(0.6 + 3.4 * lights, 0.7 + 3.6 * lights, 0.8 + 4 * lights);
  return (
    <group>
      <mesh geometry={body} material={m.paint} castShadow />
      <mesh geometry={cabin} material={m.glass} />
      {/* toit peint */}
      <mesh position={[-0.42, 1.255, 0]} rotation={[0, 0, 0.02]} material={m.paint}><boxGeometry args={[0.9, 0.03, 1.12]} /></mesh>
      {/* bas de caisse, diffuseur, calandre */}
      <mesh position={[0, 0.27, 0.95]} material={m.black}><boxGeometry args={[2.2, 0.07, 0.04]} /></mesh>
      <mesh position={[0, 0.27, -0.95]} material={m.black}><boxGeometry args={[2.2, 0.07, 0.04]} /></mesh>
      <mesh position={[2.47, 0.36, 0]} rotation={[0, 0, 0.25]} material={m.black}><boxGeometry args={[0.05, 0.16, 1.3]} /></mesh>
      <mesh position={[-2.46, 0.34, 0]} material={m.black}><boxGeometry args={[0.06, 0.12, 1.4]} /></mesh>
      {/* phares avant : fines lames LED inclinées */}
      {[-1, 1].map((sd) => (
        <group key={sd}>
          <mesh position={[2.34, 0.60, 0.62 * sd]} rotation={[0, 0.35 * sd, -0.25]} material={m.headlight}><boxGeometry args={[0.32, 0.035, 0.34]} /></mesh>
          <mesh position={[2.40, 0.55, 0.70 * sd]} rotation={[0, 0.3 * sd, 0]} material={m.headlight}><boxGeometry args={[0.04, 0.02, 0.2]} /></mesh>
          {/* rétroviseur */}
          <mesh position={[0.62, 0.98, 0.98 * sd]} material={m.paint}><boxGeometry args={[0.18, 0.09, 0.16]} /></mesh>
        </group>
      ))}
      {/* feux arrière : bandeau rouge sur toute la largeur */}
      <mesh position={[-2.42, 0.73, 0]} material={m.tail}><boxGeometry args={[0.03, 0.045, 1.66]} /></mesh>
      {[-1, 1].map((sd) => <mesh key={'t' + sd} position={[-2.40, 0.70, 0.78 * sd]} material={m.tail}><boxGeometry args={[0.05, 0.09, 0.16]} /></mesh>)}
      {/* roues */}
      {[[-1.45, 0.83], [-1.45, -0.83], [1.42, 0.83], [1.42, -0.83]].map(([x, z], i) => <Wheel key={i} x={x} z={z} spin={spin} m={m} />)}
    </group>
  );
};

// ---------- ville néon ----------
function windowsTex(seed: number) {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#07080d'; c.fillRect(0, 0, 64, 128);
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let y = 2; y < 128; y += 5) for (let x = 2; x < 64; x += 5) {
    if (r() < 0.42) { const w = r(); c.fillStyle = w < 0.6 ? '#ffd9a0' : w < 0.85 ? '#a8d8ff' : '#ff9fd0'; c.globalAlpha = 0.5 + r() * 0.5; c.fillRect(x, y, 3, 3); }
  }
  c.globalAlpha = 1;
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const City: React.FC = () => {
  const items = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number]; tex: number; neon?: string }[] = [];
    let s = 7;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 70; i++) {
      const ang = r() * Math.PI * 2, d = 32 + r() * 70;
      const h = 12 + r() * 60, w = 6 + r() * 10;
      out.push({ p: [Math.cos(ang) * d, h / 2, Math.sin(ang) * d], s: [w, h, w * (0.6 + r() * 0.8)], tex: i % 4, neon: r() < 0.45 ? ['#ff2fa3', '#29e0ff', '#8a5cff', '#ff9a2f'][i % 4] : undefined });
    }
    return out;
  }, []);
  const texs = useMemo(() => [0, 1, 2, 3].map((i) => windowsTex(11 + i * 7)), []);
  return (
    <>
      {items.map((b, i) => (
        <group key={i} position={b.p}>
          <mesh>
            <boxGeometry args={b.s} />
            <meshBasicMaterial map={texs[b.tex]} color="#9aa3b5" toneMapped={false} onUpdate={(mm) => { (mm.map as THREE.Texture).repeat.set(b.s[0] / 8, b.s[1] / 12); }} />
          </mesh>
          {b.neon && <mesh position={[0, b.s[1] * (0.2 + (i % 5) * 0.12) - b.s[1] / 2, 0]}><boxGeometry args={[b.s[0] + 0.3, 0.5, b.s[2] + 0.3]} /><meshBasicMaterial color={new THREE.Color(b.neon).multiplyScalar(3.2)} toneMapped={false} /></mesh>}
        </group>
      ))}
    </>
  );
};

// ---------- traînées lumineuses (vitesse) ----------
const Trails: React.FC<{ t: number; on: number }> = ({ t, on }) => (
  <>
    {Array.from({ length: 24 }, (_, i) => {
      const lane = (i % 6) - 2.5, y = 0.25 + (i % 3) * 0.5;
      const x = ((i * 7.3 - t * 60) % 80 + 80) % 80 - 40;
      const col = i % 3 === 0 ? '#ff2f5a' : i % 3 === 1 ? '#29e0ff' : '#ffffff';
      return <mesh key={i} position={[x, y, lane * 2.6 + (lane > 0 ? 3 : -3)]}><boxGeometry args={[9, 0.04, 0.04]} /><meshBasicMaterial color={new THREE.Color(col).multiplyScalar(4 * on)} toneMapped={false} transparent opacity={on} /></mesh>;
    })}
  </>
);

// ---------- plans caméra ----------
type Shot = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; carX: number; spin: number; roll?: number };
function shot(t: number): Shot & { idx: number; lt: number } {
  const idx = CUTS.filter((c) => t >= c).length - 1;
  const lt = t - CUTS[idx];
  const d = (CUTS[idx + 1] ?? PB_DUR) - CUTS[idx];
  const k = lt / d;
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  switch (idx) {
    case 0: // gros plan face avant, phares qui s'allument
      return { idx, lt, pos: V(5.6 - k * 0.6, 0.75 + k * 0.1, 2.6 - k * 0.8), look: V(1.5, 0.55, 0.1), fov: 34, carX: 0, spin: 0 };
    case 1: // travelling latéral bas, la voiture roule
      return { idx, lt, pos: V(-2.5 + k * 3.5, 0.35, 5.2), look: V(-1.2 + k * 3.8, 0.7, 0), fov: 34, carX: k * 2.2, spin: k * 2.2 / 0.36 };
    case 2: // macro sur la roue avant qui tourne
      return { idx, lt, pos: V(1.42 + 1.1 * Math.cos(1.2 + k * 0.5), 0.62, 0.83 + 2.9 - k * 0.35), look: V(1.42, 0.45, 0.9), fov: 30, carX: 0, spin: lt * 14 };
    case 3: // 3/4 avant en orbite, plongée légère
      return { idx, lt, pos: V(5.2 * Math.cos(0.45 + k * 0.7), 1.4 - k * 0.5, 5.2 * Math.sin(0.45 + k * 0.7)), look: V(0.4, 0.6, 0), fov: 36, carX: 0, spin: lt * 3 };
    case 4: // plan drone au-dessus, la ville autour
      return { idx, lt, pos: V(-6 + k * 4, 9 - k * 3, 7 - k * 2), look: V(0, 0.5, 0), fov: 40, carX: 0, spin: lt * 4, roll: -0.12 + k * 0.1 };
    case 5: // arrière, accélération, traînées de lumière
      return { idx, lt, pos: V(-7.2 + k * 1.2, 0.8, 1.6), look: V(-1.5 + k * 3, 0.7, 0), fov: 38, carX: k * k * 5, spin: lt * 25, roll: 0.03 * Math.sin(lt * 30) * k };
    default: // plan final héroïque qui tourne lentement
      return { idx, lt, pos: V(12.5 * Math.cos(0.45 + k * 0.35), 1.7, 12.5 * Math.sin(0.45 + k * 0.35)), look: V(0, 0.9, 0), fov: 30, carX: 0, spin: 0 };
  }
}

const Cam: React.FC<{ s: Shot }> = ({ s }) => {
  const { camera, gl } = useThree();
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
  const c = camera as THREE.PerspectiveCamera;
  c.position.copy(s.pos); c.lookAt(s.look);
  if (s.roll) c.rotateZ(s.roll);
  c.fov = s.fov; c.near = 0.05; c.far = 400; c.updateProjectionMatrix();
  return null;
};

// matériaux de la voiture (réutilisés par l'histoire dans le quartier)
export function carMats(): Record<string, THREE.Material> {
  return {
    paint: new THREE.MeshPhysicalMaterial({ color: PAINT, metalness: 0.3, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.8 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#0a0f16', metalness: 0.2, roughness: 0.05, clearcoat: 1, envMapIntensity: 2.2 }),
    black: new THREE.MeshStandardMaterial({ color: '#0b0c0f', roughness: 0.4, metalness: 0.3 }),
    tyre: new THREE.MeshStandardMaterial({ color: '#111214', roughness: 0.85 }),
    rim: new THREE.MeshStandardMaterial({ color: '#1b1e24', roughness: 0.3, metalness: 0.9 }),
    chrome: new THREE.MeshStandardMaterial({ color: '#c9d2dc', roughness: 0.12, metalness: 1, envMapIntensity: 2 }),
    disc: new THREE.MeshStandardMaterial({ color: '#5d6068', roughness: 0.35, metalness: 0.9 }),
    caliper: new THREE.MeshStandardMaterial({ color: '#ff4a2f', roughness: 0.35, metalness: 0.2 }),
    headlight: new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
    tail: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff1530').multiplyScalar(4), toneMapped: false }),
  };
}

const Scene: React.FC<{ t: number }> = ({ t }) => {
  const { gl, scene } = useThree();
  const env = useMemo(() => neonEnv(gl), [gl]);
  scene.environment = env;
  const m = useMemo(() => ({
    ...carMats(),
    ground: new THREE.MeshStandardMaterial({ color: '#06070b', roughness: 0.22, metalness: 0.7, transparent: true, opacity: 0.86, envMapIntensity: 1.2 }),
  }), []);
  const s = shot(t);
  const lights = s.idx === 0 ? sm(cl((s.lt - 0.35) / 0.25)) * (s.lt > 0.55 && s.lt < 0.62 ? 0.4 : 1) : 1;
  const trails = s.idx === 5 ? sm(cl(s.lt / 0.6)) : s.idx === 1 ? 0.35 : 0;
  return (
    <>
      <color attach="background" args={['#04050a']} />
      <fog attach="fog" args={['#0a0c18', 40, 140]} />
      <Cam s={s} />
      <hemisphereLight args={['#5a6aa0', '#0a0a10', 0.35]} />
      <spotLight position={[0, 9, 0]} angle={0.6} penumbra={0.8} intensity={90} color="#f2f8ff" />
      <directionalLight position={[6, 5, 6]} intensity={0.9} color="#dff0ff" />
      <pointLight position={[4, 1.5, 4]} intensity={18} color="#29e0ff" distance={14} />
      <pointLight position={[-4, 1.5, -4]} intensity={18} color="#ff2fa3" distance={14} />
      <pointLight position={[-5, 2, 3]} intensity={10} color="#8a5cff" distance={14} />
      <group position={[s.carX, 0, 0]}>
        <Car m={m} spin={s.spin} lights={lights} />
        {/* reflet de la voiture sous le sol mouillé */}
        <group scale={[1, -1, 1]}><Car m={m} spin={s.spin} lights={lights} /></group>
        <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[5.6, 2.4]} /><meshBasicMaterial color="#000" transparent opacity={0.55} depthWrite={false} /></mesh>
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={m.ground}><circleGeometry args={[200, 64]} /></mesh>
      {/* lignes de sol (parking / route) */}
      {Array.from({ length: 14 }, (_, i) => <mesh key={i} position={[-26 + i * 4, 0.01, 2.6]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[2, 0.08]} /><meshBasicMaterial color="#c9d0dc" transparent opacity={0.35} /></mesh>)}
      <City />
      <Trails t={t} on={trails} />
    </>
  );
};

// ---------- textes ----------
const WORDS: { a: number; b: number; txt: string; size?: number; y?: number }[] = [
  { a: 0.35, b: CUTS[1] - 0.05, txt: 'TA VOITURE.' },
  { a: CUTS[1] + 0.15, b: CUTS[2] - 0.05, txt: 'TA COULEUR.' },
  { a: CUTS[2] + 0.15, b: CUTS[3] - 0.05, txt: 'LA PRÉCISION.' },
  { a: CUTS[3] + 0.15, b: CUTS[4] - 0.05, txt: 'LA PUISSANCE.' },
  { a: CUTS[4] + 0.25, b: CUTS[5] - 0.05, txt: "LA NUIT T'APPARTIENT.", size: 86 },
];
const Title: React.FC<{ t: number }> = ({ t }) => {
  const w = WORDS.find((x) => t >= x.a && t < x.b);
  const end = t >= CUTS[6] + 0.3;
  const k = end ? sm(cl((t - CUTS[6] - 0.3) / 0.5)) : 0;
  return (
    <>
      {w && (() => {
        const lt = t - w.a;
        const pop = 1 + 0.25 * Math.exp(-lt * 14);
        const jit = lt < 0.12 ? (Math.random() - 0.5) * 0 + Math.sin(lt * 300) * 6 : 0;
        return (
          <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 900 }}>
            <div style={{ fontFamily: 'Inter, sans-serif', fontWeight: 900, fontStyle: 'italic', fontSize: w.size ?? 110, color: '#fff', letterSpacing: -2, transform: `translateX(${jit}px) scale(${pop}) skewX(-6deg)`, textShadow: `0 0 28px ${BLUE}, 0 6px 18px rgba(0,0,0,0.85)` }}>{w.txt}</div>
          </AbsoluteFill>
        );
      })()}
      {end && (
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 980, opacity: k }}>
          <div style={{ fontFamily: 'Inter, sans-serif', fontWeight: 900, fontStyle: 'italic', fontSize: 150, color: BLUE, letterSpacing: -4, transform: `scale(${1.15 - 0.15 * k}) skewX(-6deg)`, textShadow: `0 0 40px ${BLUE}, 0 8px 20px rgba(0,0,0,0.9)` }}>BLEU GLACE</div>
          <div style={{ fontFamily: 'Inter, sans-serif', fontWeight: 700, fontSize: 40, color: '#e9f6ff', letterSpacing: 14, marginTop: 10, opacity: sm(cl((t - CUTS[6] - 0.8) / 0.5)) }}>ÉDITION NUIT</div>
        </AbsoluteFill>
      )}
    </>
  );
};

export const PubBleu: React.FC<{ clean?: boolean }> = ({ clean = false }) => {
  const frame = useCurrentFrame();
  const t = frame / PB_FPS;
  // flash blanc bref sur chaque coupe
  const since = Math.min(...CUTS.filter((c) => c > 0 && t >= c).map((c) => t - c), 9);
  const flash = since < 0.12 ? 0.55 * (1 - since / 0.12) : 0;
  const fadeIn = interpolate(t, [0, 0.25], [0, 1], { extrapolateRight: 'clamp' });
  const fadeOut = interpolate(t, [PB_DUR - 0.4, PB_DUR], [1, 0], { extrapolateLeft: 'clamp', easing: Easing.in(Easing.quad) });
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <AbsoluteFill style={{ opacity: fadeIn * fadeOut }}>
        <ThreeCanvas width={W} height={H} gl={{ antialias: true }}>
          <Scene t={t} />
          <EffectComposer multisampling={0}>
            <Bloom luminanceThreshold={0.75} luminanceSmoothing={0.2} intensity={1.15} mipmapBlur />
            <ChromaticAberration offset={new THREE.Vector2(0.0008, 0.0006)} radialModulation={false} modulationOffset={0} />
            <Noise opacity={0.05} />
            <Vignette offset={0.25} darkness={0.75} />
          </EffectComposer>
        </ThreeCanvas>
        {!clean && <Title t={t} />}
      </AbsoluteFill>
      {!clean && <AbsoluteFill style={{ backgroundColor: '#fff', opacity: flash }} />}
    </AbsoluteFill>
  );
};
