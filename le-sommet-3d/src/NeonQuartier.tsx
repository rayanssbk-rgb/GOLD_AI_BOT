// « Néon 86 » : le quartier dans une ambiance années 80 façon Miami (coucher de soleil rose/orange, néons,
// palmiers, soleil rayé), personnage en doudoune noire vu de dos, GT rouge garée, interface de jeu originale.
// Rendu haute qualité (textures lissées, ombrage doux, bloom). Aucun élément repris d'un jeu existant.
import React, { useMemo } from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette, Noise } from '@react-three/postprocessing';
import * as THREE from 'three';
import { Scene, CamPose, setHQ } from './PS2Rue';
import { GTRouge, gtMats } from './GTRouge';
import { Human } from './three/Human';
import { walkBody } from './three/lib';

export const NQ_FPS = 30;
export const NQ_DUR = 35;
const W = 1080, H = 1920;
const PINK = '#ff3fa4', CYAN = '#2ee6ff';
const neonMat = (c: string, k = 3.2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false, fog: false });

// ---------- soleil rayé à l'horizon ----------
function sunTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#fff3a8'); g.addColorStop(0.45, '#ffb347'); g.addColorStop(1, '#ff3f8e');
  c.fillStyle = g; c.beginPath(); c.arc(128, 128, 124, 0, Math.PI * 2); c.fill();
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 7; i++) { const y = 140 + i * 17, h = 3 + i * 1.6; c.fillRect(0, y, 256, h); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const Sun: React.FC = () => {
  const tx = useMemo(() => sunTex(), []);
  const dir = new THREE.Vector3(-45, 15, -120).normalize().multiplyScalar(520);
  return (
    <>
      <sprite position={dir.toArray()} scale={[150, 150, 1]}><spriteMaterial map={tx} fog={false} toneMapped={false} color={new THREE.Color(1.6, 1.4, 1.4)} /></sprite>
      <sprite position={dir.clone().multiplyScalar(0.99).toArray()} scale={[420, 420, 1]}><spriteMaterial map={glowTex()} fog={false} transparent opacity={0.35} color="#ff6aa0" depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </>
  );
};
let _glow: THREE.Texture | null = null;
function glowTex() {
  if (_glow) return _glow;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d')!; const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 128, 128); _glow = new THREE.CanvasTexture(cv); return _glow;
}

// ---------- palmiers ----------
export const Palm: React.FC<{ p: [number, number]; h?: number; lean?: number; rot?: number; seed?: number }> = ({ p, h = 9, lean = 0.12, rot = 0, seed = 1 }) => {
  const mats = useMemo(() => ({
    trunk: new THREE.MeshStandardMaterial({ color: '#6b4a3a', roughness: 0.9 }),
    frond: new THREE.MeshStandardMaterial({ color: '#1f5a3a', roughness: 0.7, side: THREE.DoubleSide }),
  }), []);
  const frond = useMemo(() => {
    const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(1.6, 0.55, 3.4, 0); s.quadraticCurveTo(1.6, -0.55, 0, 0);
    const g = new THREE.ShapeGeometry(s, 8); const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); pos.setZ(i, -0.18 * x * x); }     // retombe
    g.computeVertexNormals(); return g;
  }, []);
  const segs = 9;
  let x = 0, y = 0;
  const parts: JSX.Element[] = [];
  for (let i = 0; i < segs; i++) {
    const a = lean * (i / segs) * 2.2;
    const len = h / segs;
    parts.push(<mesh key={i} position={[x + Math.sin(a) * len / 2, y + Math.cos(a) * len / 2, 0]} rotation={[0, 0, -a]} material={mats.trunk}><cylinderGeometry args={[0.17 - i * 0.007, 0.2 - i * 0.007, len * 1.02, 8]} /></mesh>);
    x += Math.sin(a) * len; y += Math.cos(a) * len;
  }
  return (
    <group position={[p[0], 0, p[1]]} rotation={[0, rot, 0]}>
      {parts}
      <group position={[x, y, 0]}>
        {Array.from({ length: 11 }, (_, i) => (
          <group key={i} rotation={[0, (i / 11) * Math.PI * 2 + seed, 0]}>
            <mesh geometry={frond} material={mats.frond} rotation={[-Math.PI / 2, 0, 0.15 - ((i * 37 + seed) % 5) * 0.06]} />
          </group>
        ))}
      </group>
    </group>
  );
};

// ---------- néons sur les bâtiments ----------
const Neons: React.FC = () => {
  const p = useMemo(() => neonMat(PINK), []), c = useMemo(() => neonMat(CYAN), []), o = useMemo(() => neonMat('#ffb347', 2.6), []);
  return (
    <>
      {/* grand immeuble : liseré rose en haut, filets cyan sur les angles */}
      <mesh position={[22, 17.9, -36.85]} material={p}><boxGeometry args={[62, 0.22, 0.22]} /></mesh>
      <mesh position={[22, 3.2, -36.85]} material={c}><boxGeometry args={[62, 0.14, 0.14]} /></mesh>
      {[-9, 53].map((x) => <mesh key={x} position={[x, 9, -36.85]} material={c}><boxGeometry args={[0.18, 18, 0.18]} /></mesh>)}
      {/* immeuble blanc de la petite rue */}
      {[-3.1, -24.9].map((z) => <mesh key={z} position={[-16.4, 7, z]} material={c}><boxGeometry args={[0.16, 14, 0.16]} /></mesh>)}
      <mesh position={[-16.4, 13.9, -14]} material={p}><boxGeometry args={[0.18, 0.2, 22]} /></mesh>
      {/* enseignes (sans texte) sur les maisons de la route du fond */}
      {[[-44, PINK], [-30, CYAN], [-6, '#ffb347'], [6, PINK], [20, CYAN]].map(([x, col], i) => (
        <group key={i} position={[x as number, 2.8, -68.9]}>
          <mesh material={i % 3 === 2 ? o : i % 2 ? c : p}><boxGeometry args={[4.5, 0.18, 0.12]} /></mesh>
          <mesh position={[0, 0.9, 0]} material={i % 2 ? p : c}><boxGeometry args={[3.2, 0.12, 0.12]} /></mesh>
        </group>
      ))}
    </>
  );
};

// ---------- reflets de la carrosserie : coucher de soleil néon ----------
function neonEnv(gl: THREE.WebGLRenderer) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  const c = cv.getContext('2d')!; const g = c.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#1a0a3a'); g.addColorStop(0.38, '#8a2a86'); g.addColorStop(0.47, '#ff5f8f'); g.addColorStop(0.52, '#ffc070'); g.addColorStop(0.56, '#3a1838'); g.addColorStop(1, '#120a14');
  c.fillStyle = g; c.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? CYAN : PINK; c.fillRect((i * 37) % 512, 126 + (i % 3) * 3, 14, 3); }
  const t = new THREE.CanvasTexture(cv); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.PMREMGenerator(gl).fromEquirectangular(t).texture;
}
const Env: React.FC = () => {
  const { gl, scene } = useThree();
  const env = useMemo(() => neonEnv(gl), [gl]);
  scene.environment = env;
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
  return null;
};

const OUTFIT = { Outfit_Top: '#0e0e11', Outfit_Bottom: '#131317' };

// ---------- plan (image fixe pour l'instant) ----------
function pose(t: number): { cam: CamPose; hero: { p: [number, number]; yaw: number; phase: number } } {
  void t;
  return {
    cam: { pos: [-7.0, 1.7, 4.4], yaw: 0.3, pitch: 0.02, fov: 52, pr: 2 },
    hero: { p: [-8.1, 1.0], yaw: Math.PI + 0.28, phase: 0.9 },
  };
}

// ---------- interface de jeu (originale) ----------
const Hud: React.FC = () => {
  const R = 150;
  return (
    <AbsoluteFill style={{ fontFamily: 'Inter, sans-serif', pointerEvents: 'none' }}>
      {/* heure + argent + niveau d'alerte, en haut à droite */}
      <div style={{ position: 'absolute', top: 120, right: 60, textAlign: 'right' }}>
        <div style={{ fontWeight: 700, fontSize: 40, color: '#fff', letterSpacing: 4, textShadow: `0 0 12px ${CYAN}, 0 2px 4px #000` }}>19:42</div>
        <div style={{ fontWeight: 900, fontStyle: 'italic', fontSize: 66, letterSpacing: 1, color: '#fff', WebkitTextStroke: '2px #2a0b33', textShadow: `0 0 18px ${PINK}, 0 0 36px ${PINK}` }}>€ 001 250</div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
          {[0, 1, 2, 3, 4].map((i) => <div key={i} style={{ width: 26, height: 26, transform: 'rotate(45deg)', border: '3px solid #fff', background: i < 0 ? PINK : 'rgba(0,0,0,0.25)', boxShadow: `0 0 8px ${CYAN}` }} />)}
        </div>
      </div>
      {/* mini-carte du quartier, en bas à gauche */}
      <svg width={2 * R + 40} height={2 * R + 40} style={{ position: 'absolute', left: 40, bottom: 260 }}>
        <defs><clipPath id="mm"><circle cx={R + 20} cy={R + 20} r={R} /></clipPath></defs>
        <circle cx={R + 20} cy={R + 20} r={R + 6} fill="none" stroke={PINK} strokeWidth={5} style={{ filter: `drop-shadow(0 0 8px ${PINK})` }} />
        <g clipPath="url(#mm)">
          <rect width={2 * R + 40} height={2 * R + 40} fill="#1b0f2c" opacity={0.85} />
          <g transform={`translate(${R + 20} ${R + 20}) scale(2.2) rotate(${-0.3 * 57.3})`}>
            <rect x={-60} y={-66} width={120} height={9} fill="#5c4a72" />                       {/* route du fond */}
            <rect x={-16} y={-62} width={6} height={60} fill="#5c4a72" />                         {/* petite rue */}
            <rect x={-12} y={-10} width={24} height={22} fill="#3a2d4c" />                       {/* place */}
            <rect x={-2} y={-2} width={9} height={80} fill="#4c3a5e" transform="rotate(-50)" />  {/* allée */}
            <rect x={-9} y={-51} width={62} height={14} fill="#2a2038" />                        {/* immeuble */}
            <circle cx={-11.4} cy={-9.5} r={2.2} fill="#ff2a3a" />                               {/* GT rouge */}
            <polygon points={'-8.1,-0.6 -6.7,3.4 -8.1,2.4 -9.5,3.4'} fill="#fff" transform="rotate(-164 -8.1 1)" />
          </g>
          <circle cx={R + 20} cy={R + 20} r={R} fill="none" stroke="#000" strokeOpacity={0.4} strokeWidth={20} />
        </g>
      </svg>
      {/* objectif */}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 150, textAlign: 'center', fontWeight: 800, fontSize: 46, color: '#fff', textShadow: '0 3px 8px #000, 0 0 2px #000' }}>
        Récupère la <span style={{ color: PINK, textShadow: `0 0 12px ${PINK}, 0 3px 8px #000` }}>GT rouge</span>.
      </div>
    </AbsoluteFill>
  );
};

export const NeonQuartier: React.FC = () => {
  setHQ(true);
  const frame = useCurrentFrame();
  const t = frame / NQ_FPS;
  const s = pose(t);
  const carM = useMemo(() => gtMats(), []);
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <ThreeCanvas width={W} height={H} gl={{ antialias: true, powerPreference: 'high-performance' }}>
        <Scene t={t} pose={s.cam} dawn neon>
          <Env />
          <Sun />
          <Neons />
          {[[-9.2, -21], [-9.2, -30], [-9.2, -39], [-16.8, -30], [-16.8, -40], [2, -14], [6, -27], [-3, 4.5], [5.5, 4.2], [-21, 2.5]].map(([x, z], i) => (
            <Palm key={i} p={[x, z]} h={8 + (i % 3) * 1.6} lean={0.1 + (i % 4) * 0.04} rot={i * 1.7} seed={i} />
          ))}
          <group position={[-11.4, 0, -9.5]} rotation={[0, -Math.PI / 2, 0]}>
            <GTRouge m={carM} spin={0} lights={1} />
          </group>
          <group position={[s.hero.p[0], 0, s.hero.p[1]]} rotation={[0, s.hero.yaw, 0]}>
            <Human file="human.glb" outfit={OUTFIT} body={walkBody(s.hero.phase, 0.15)} puffer />
          </group>
        </Scene>
        <EffectComposer multisampling={4}>
          <Bloom luminanceThreshold={0.82} luminanceSmoothing={0.2} intensity={1.05} mipmapBlur />
          <Noise opacity={0.03} />
          <Vignette offset={0.3} darkness={0.6} />
        </EffectComposer>
      </ThreeCanvas>
      <Hud />
    </AbsoluteFill>
  );
};
