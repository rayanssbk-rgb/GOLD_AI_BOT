// « Et si un astéroïde frappait la Terre ? » — TikTok 9:16, ~65 s, sous-titres mot à mot, sans musique.
// 13 plans 3D : espace, poursuite, entrée atmosphérique, impact, cratère, séisme (quartier), tsunami,
// pluie de débris (quartier), hiver d'impact, quartier gelé, dinosaures, Terre bleue, déviation par une sonde.
import React, { useMemo, useState } from 'react';
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette, Noise } from '@react-three/postprocessing';
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Scene, Mood, setHQ } from './PS2Rue';
import { Palm } from './NeonQuartier';
import CAPS from './asteroide_captions.json';

export const AST_FPS = 30;
export const AST_DUR = 58;
// Le montage a été calé sur une première voix (65 s). La voix actuelle (Mark, plus rapide) est recalée
// par une déformation du temps : chaque phrase de la nouvelle voix tombe sur le début de son plan.
const OLD_DUR = 65;
const WARP: [number, number][] = [[0, 0], [0.37, 0.44], [4.54, 6.04], [10.2, 12.46], [14.87, 16.43], [18.08, 20.43], [22.55, 24.84], [27.02, 29.6],
  [32.91, 36.85], [34.72, 38.27], [37.12, 41.92], [42.24, 46.9], [47.97, 53.97], [48.86, 55.1], [53.09, 59.87], [56.34, 63.42], [AST_DUR, OLD_DUR]];
export function warp(t: number) {
  for (let i = 1; i < WARP.length; i++) {
    const [n0, o0] = WARP[i - 1], [n1, o1] = WARP[i];
    if (t <= n1) return o0 + (o1 - o0) * Math.max(0, (t - n0) / (n1 - n0));
  }
  return OLD_DUR;
}
const W = 1080, H = 1920;
const sm = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
function hash(i: number) { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); }

// ---------- découpage ----------
const PLANS: [string, number, number][] = [
  ['espace', 0, 6.0], ['poursuite', 6.0, 8.7], ['entree', 8.7, 11.2], ['impact', 11.2, 16.3], ['cratere', 16.3, 20.4],
  ['seisme', 20.4, 24.75], ['tsunami', 24.75, 29.45], ['debris', 29.45, 36.6], ['hiver', 36.6, 42.0], ['gel', 42.0, 46.6],
  ['dinos', 46.6, 53.6], ['terre', 53.6, 60.0], ['sonde', 60.0, OLD_DUR],
];
const IMPACT_T = 12.45;
const P0 = V(0.35, 0.25, 0.9).normalize();          // point d'impact (face éclairée)
const SUN = V(1, 0.35, 0.75).normalize();

// ---------- textures (chargées une fois) ----------
const texCache: Record<string, THREE.Texture> = {};
function useTex(paths: string[]) {
  const missing = paths.filter((p) => !texCache[p]);
  const [handle] = useState(() => (missing.length ? delayRender('textures') : null));
  useMemo(() => {
    let n = missing.length;
    for (const p of missing) {
      texCache[p] = new THREE.TextureLoader().load(staticFile(p), () => { if (--n === 0 && handle !== null) continueRender(handle); }, undefined, () => { if (--n === 0 && handle !== null) continueRender(handle); });
      texCache[p].colorSpace = p.includes('normal') || p.includes('specular') ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      texCache[p].anisotropy = 8;
    }
  }, []);
  return paths.map((p) => texCache[p]);
}

// ---------- caméra pour les plans spatiaux ----------
const Cam: React.FC<{ pos: THREE.Vector3; look: THREE.Vector3; fov?: number; roll?: number; up?: THREE.Vector3; near?: number; far?: number }> = ({ pos, look, fov = 40, roll = 0, up, near = 0.001, far = 2000 }) => {
  const { camera, gl } = useThree();
  gl.setPixelRatio(1);
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.0;
  const c = camera as THREE.PerspectiveCamera;
  c.position.copy(pos); c.up.copy(up ?? V(0, 1, 0)); c.lookAt(look); if (roll) c.rotateZ(roll);
  c.fov = fov; c.near = near; c.far = far; c.updateProjectionMatrix();
  return null;
};
const shake = (t: number, amp: number) => V(Math.sin(t * 61) * amp, Math.sin(t * 47 + 1) * amp, Math.sin(t * 53 + 2) * amp * 0.5);

// ---------- Terre ----------
const Earth: React.FC<{ t: number; ash?: number; dim?: number; spin?: number }> = ({ t, ash = 0, dim = 1, spin = 0.012 }) => {
  const [day, night, clouds] = useTex(['terre/earth_atmos_2048.jpg', 'terre/earth_lights_2048.png', 'terre/earth_clouds_rgba.png']);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { day: { value: day }, night: { value: night }, sun: { value: SUN.clone() }, dim: { value: 1 }, ash: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D day; uniform sampler2D night; uniform vec3 sun; uniform float dim; uniform float ash; varying vec2 vUv; varying vec3 vN;
      void main(){ float l=dot(normalize(vN),sun); vec3 d=texture2D(day,vUv).rgb; vec3 n=texture2D(night,vUv).rgb;
        vec3 c=d*(max(l,0.)*1.15+0.04)*dim + n*smoothstep(0.05,-0.25,l)*1.3*(1.-ash);
        c=mix(c, vec3(0.16,0.15,0.15)*(max(l,0.)*0.8+0.05), ash); gl_FragColor=vec4(c,1.); }`,
  }), [day, night]);
  mat.uniforms.dim.value = dim; mat.uniforms.ash.value = ash;
  const cmat = useMemo(() => new THREE.MeshLambertMaterial({ map: clouds, transparent: true, depthWrite: false }), [clouds]);
  cmat.color.setRGB(lerp(1, 0.32, ash), lerp(1, 0.3, ash), lerp(1, 0.3, ash)); cmat.opacity = lerp(0.85, 1, ash);
  const atm = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { col: { value: new THREE.Color(0.35, 0.62, 1.0) }, k: { value: 1 } }, transparent: true, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 w=modelMatrix*vec4(position,1.); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 col; uniform float k; varying vec3 vN; varying vec3 vV; void main(){ float f=pow(clamp(1.0-abs(dot(vN,vV)),0.,1.),3.0); gl_FragColor=vec4(col*f*1.6*k,f*k); }`,
  }), []);
  (atm.uniforms.col.value as THREE.Color).setRGB(lerp(0.35, 0.55, ash), lerp(0.62, 0.45, ash), lerp(1.0, 0.4, ash)); atm.uniforms.k.value = lerp(1, 0.6, ash) * dim;
  return (
    <group rotation={[0.1, t * spin, 0]}>
      <mesh material={mat}><sphereGeometry args={[1, 128, 96]} /></mesh>
      <mesh material={cmat} rotation={[0, t * 0.004, 0]}><sphereGeometry args={[1.008, 96, 64]} /></mesh>
      <mesh material={atm}><sphereGeometry args={[1.06, 96, 64]} /></mesh>
    </group>
  );
};
const Stars: React.FC<{ n?: number }> = ({ n = 2500 }) => {
  const g = useMemo(() => {
    const p: number[] = [], c: number[] = [];
    for (let i = 0; i < n; i++) {
      const u = hash(i) * 2 - 1, a = hash(i + 7) * Math.PI * 2, r = Math.sqrt(1 - u * u);
      p.push(r * Math.cos(a) * 900, u * 900, r * Math.sin(a) * 900);
      const b = 0.3 + 0.7 * hash(i + 3) ** 3; c.push(b, b, b * (0.9 + 0.2 * hash(i + 9)));
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return geo;
  }, [n]);
  return <points geometry={g}><pointsMaterial size={1.4} sizeAttenuation={false} vertexColors toneMapped={false} /></points>;
};
const SpaceLight: React.FC<{ k?: number }> = ({ k = 1 }) => (<><ambientLight intensity={0.05} /><directionalLight position={SUN.clone().multiplyScalar(10).toArray()} intensity={2.6 * k} color="#fff4e6" /></>);

// ---------- astéroïde ----------
function Lune() {
  const [m] = useTex(['terre/moon_1024.jpg']);
  return <mesh position={[-2.2, 0.9, -3]}><sphereGeometry args={[0.27, 48, 32]} /><meshStandardMaterial map={m} roughness={1} /></mesh>;
}

function rockGeo(seed: number, detail = 5) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, detail)); const p = g.attributes.position as THREE.BufferAttribute; const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const n = v.clone().normalize();
    let d = 0;
    for (let k = 0; k < 6; k++) { const f = 1.7 * 2 ** k; d += Math.sin(n.x * f + seed + k * 1.3) * Math.sin(n.y * f * 1.1 + k) * Math.sin(n.z * f * 0.9 + seed * k) / 2 ** k; }
    for (let c = 0; c < 9; c++) {                                     // cratères
      const cd = V(Math.sin(c * 2.3 + seed), Math.cos(c * 1.7), Math.sin(c * 3.1 + 1)).normalize(); const dd = n.angleTo(cd);
      if (dd < 0.38) d -= 0.18 * Math.cos((dd / 0.38) * Math.PI / 2) ** 2;
    }
    n.multiplyScalar(1 + 0.32 * d); n.x *= 1.25; p.setXYZ(i, n.x, n.y, n.z);
  }
  g.computeVertexNormals(); return g;
}
const Rock: React.FC<{ pos: THREE.Vector3; scale: number; rot: number; heat?: number; seed?: number }> = ({ pos, scale, rot, heat = 0, seed = 3 }) => {
  const g = useMemo(() => rockGeo(seed), [seed]);
  const m = useMemo(() => new THREE.MeshStandardMaterial({ color: '#5d544c', roughness: 0.96, metalness: 0.02 }), []);
  m.emissive.setRGB(1.0 * heat, 0.35 * heat, 0.08 * heat);
  return <mesh geometry={g} material={m} position={pos} scale={scale} rotation={[rot * 0.7, rot, rot * 0.3]} />;
};
let _glow: THREE.Texture | null = null;
function glowTex() {
  if (_glow) return _glow;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 128, 128); _glow = new THREE.CanvasTexture(cv); return _glow;
}
const Glow: React.FC<{ pos: THREE.Vector3 | [number, number, number]; size: number; color: string; k?: number; nd?: boolean }> = ({ pos, size, color, k = 1, nd = false }) => (
  <sprite position={Array.isArray(pos) ? pos : pos.toArray()} scale={[size, size, 1]} renderOrder={nd ? 10 : 0}>
    <spriteMaterial map={glowTex()} color={new THREE.Color(color).multiplyScalar(k)} transparent depthWrite={false} depthTest={!nd} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} />
  </sprite>
);
// fumée / feu : sprites texturés (bruit fractal procédural), 4 variantes
const _smoke: THREE.Texture[] = [];
function smokeTex(v: number) {
  v = ((v % 4) + 4) % 4;
  if (_smoke[v]) return _smoke[v];
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d')!;
  for (let i = 0; i < 140; i++) {
    const a = hash(i * 3.1 + v * 97) * Math.PI * 2, r = Math.pow(hash(i * 5.7 + v * 13), 0.7) * 78, R = 10 + 46 * hash(i * 1.3 + v * 7);
    const x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r;
    const g = c.createRadialGradient(x, y, 0, x, y, R); const al = 0.05 + 0.16 * hash(i * 2.9 + v);
    g.addColorStop(0, `rgba(255,255,255,${al})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, S, S);
  }
  c.globalCompositeOperation = 'destination-in';
  const m = c.createRadialGradient(S / 2, S / 2, S * 0.1, S / 2, S / 2, S / 2); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = m; c.fillRect(0, 0, S, S);
  const tx = new THREE.CanvasTexture(cv); _smoke[v] = tx; return tx;
}
const Puff: React.FC<{ pos: THREE.Vector3 | [number, number, number]; size: number; color: string; op?: number; k?: number; add?: boolean; v?: number; rot?: number; nd?: boolean }> = ({ pos, size, color, op = 1, k = 1, add = false, v = 0, rot = 0, nd = false }) => (
  <sprite position={Array.isArray(pos) ? pos : pos.toArray()} scale={[size, size, 1]} renderOrder={nd ? 10 : 0}>
    <spriteMaterial map={smokeTex(v)} color={new THREE.Color(color).multiplyScalar(k)} transparent opacity={Math.max(0, Math.min(1, op))} depthWrite={false} depthTest={!nd} rotation={rot}
      blending={add ? THREE.AdditiveBlending : THREE.NormalBlending} toneMapped={!add} />
  </sprite>
);
// couleur d'un gaz incandescent qui refroidit (0 = blanc, 1 = rouge sombre)
const fireCol = (u: number) => new THREE.Color('#fff4d8').lerp(new THREE.Color('#ffb040'), cl(u * 2)).lerp(new THREE.Color('#c0300a'), cl(u * 2 - 1)).getStyle();
let _lava: THREE.Texture | null = null;
function lavaTex() {
  if (_lava) return _lava;
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d')!;
  c.fillStyle = '#2a0c04'; c.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) { const x = hash(i * 7.1) * S, y = hash(i * 3.3) * S, R = 8 + 40 * hash(i * 1.9); const g = c.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, `rgba(${120 + 100 * hash(i)},${30 + 40 * hash(i + 1)},10,0.5)`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, S, S); }
  c.lineCap = 'round'; c.shadowColor = '#ff9a2a'; c.shadowBlur = 10;
  for (let i = 0; i < 140; i++) {                    // fissures incandescentes
    let x = hash(i * 11.3) * S, y = hash(i * 4.7) * S, a = hash(i * 2.1) * 6.28;
    c.strokeStyle = i % 3 ? '#ff7a1a' : '#ffd070'; c.lineWidth = 1 + 3 * hash(i * 9.9); c.beginPath(); c.moveTo(x, y);
    for (let k = 0; k < 8; k++) { a += (hash(i * 31 + k) - 0.5) * 1.4; x += Math.cos(a) * 18; y += Math.sin(a) * 18; c.lineTo(x, y); }
    c.stroke();
  }
  _lava = new THREE.CanvasTexture(cv); _lava.colorSpace = THREE.SRGBColorSpace; _lava.wrapS = _lava.wrapT = THREE.RepeatWrapping; return _lava;
}
// traînée de plasma : cône additif orienté selon la vitesse
const Trail: React.FC<{ head: THREE.Vector3; dir: THREE.Vector3; len: number; rad: number; k?: number }> = ({ head, dir, len, rad, k = 1 }) => {
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize().negate());
  const mid = head.clone().add(dir.clone().normalize().multiplyScalar(-len / 2));
  return (
    <group position={mid.toArray()} quaternion={q}>
      <mesh><coneGeometry args={[rad, len, 24, 1, true]} /><meshBasicMaterial color={new THREE.Color('#ff8a2a').multiplyScalar(2.2 * k)} transparent opacity={0.55 * k} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh>
      <mesh scale={[0.45, 0.85, 0.45]}><coneGeometry args={[rad, len, 24, 1, true]} /><meshBasicMaterial color={new THREE.Color('#fff1c0').multiplyScalar(3 * k)} transparent opacity={0.6 * k} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh>
    </group>
  );
};
// anneau à la surface du globe (onde de choc), centré sur P0, rayon angulaire th
const CapRing: React.FC<{ th: number; w: number; color: string; k: number; r?: number }> = ({ th, w, color, k, r = 1.004 }) => {
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), P0), []);
  return (
    <mesh quaternion={q}><sphereGeometry args={[r, 96, 2, 0, Math.PI * 2, Math.max(0, th - w), w]} />
      <meshBasicMaterial color={new THREE.Color(color).multiplyScalar(k)} transparent opacity={Math.min(1, k)} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh>
  );
};
const Cap: React.FC<{ th: number; color: string; k: number; r?: number }> = ({ th, color, k, r = 1.005 }) => {
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), P0), []);
  return <mesh quaternion={q}><sphereGeometry args={[r, 64, 8, 0, Math.PI * 2, 0, th]} /><meshBasicMaterial color={new THREE.Color(color).multiplyScalar(k)} transparent opacity={0.95} toneMapped={false} depthWrite={false} /></mesh>;
};
const LavaCap: React.FC<{ th: number; k: number }> = ({ th, k }) => {
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), P0), []);
  return <mesh quaternion={q}><sphereGeometry args={[1.0008, 96, 12, 0, Math.PI * 2, 0, th]} /><meshBasicMaterial map={lavaTex()} color={new THREE.Color('#ffffff').multiplyScalar(k)} toneMapped={false} depthWrite={false} transparent /></mesh>;
};
const tangent = () => { const a = V(0, 1, 0).cross(P0).normalize(); const b = P0.clone().cross(a).normalize(); return [a, b]; };

// ---------- plans spatiaux ----------
const PlanEspace: React.FC<{ lt: number; t: number }> = ({ lt, t }) => {
  const k = sm(lt / 6);
  const cam = V(lerp(1.15, 0.95, k), lerp(0.55, 0.42, k), lerp(3.6, 3.0, k));
  const fwd = cam.clone().negate().normalize(); const right = fwd.clone().cross(V(0, 1, 0)).normalize(); const up = right.clone().cross(fwd);
  const rock = cam.clone().add(fwd.clone().multiplyScalar(1.05 - 0.25 * k)).add(right.multiplyScalar(0.1)).add(up.multiplyScalar(-0.2));
  return (<>
    <Cam pos={cam} look={V(0.05, 0.25, 0)} fov={38} />
    <SpaceLight /><Stars /><Earth t={t} />
    <Rock pos={rock} scale={0.11} rot={t * 0.25} />
  </>);
};
const PlanPoursuite: React.FC<{ lt: number; t: number }> = ({ lt, t }) => {
  const k = lt / 2.7, e = k * k;
  const start = V(0.75, 0.5, 2.8), end = P0.clone().multiplyScalar(1.25);
  const rp = start.clone().lerp(end, e);
  const dir = end.clone().sub(start).normalize();
  const cam = rp.clone().add(dir.clone().multiplyScalar(-0.22)).add(V(0, 0.05, 0)).add(shake(t, 0.002 + 0.004 * k));
  return (<>
    <Cam pos={cam} look={rp.clone().add(dir.clone().multiplyScalar(0.6))} fov={lerp(42, 55, e)} />
    <SpaceLight /><Stars /><Earth t={t} />
    <Rock pos={rp} scale={0.035} rot={t * 1.2} />
    {/* lignes de vitesse */}
    {Array.from({ length: 40 }, (_, i) => {
      const off = V(hash(i) - 0.5, hash(i + 1) - 0.5, hash(i + 2) - 0.5).multiplyScalar(0.25);
      const z = ((hash(i + 3) * 1.2 - lt * 1.6) % 1.2 + 1.2) % 1.2;
      const p = rp.clone().add(off).add(dir.clone().multiplyScalar(z - 0.2));
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
      return <mesh key={i} position={p.toArray()} quaternion={q}><cylinderGeometry args={[0.0004, 0.0004, 0.08 + 0.1 * e, 4]} /><meshBasicMaterial color="#cfe3ff" transparent opacity={0.35 * k} toneMapped={false} /></mesh>;
    })}
  </>);
};
const PlanEntree: React.FC<{ lt: number; t: number }> = ({ lt, t }) => {
  const k = lt / 2.5;
  const [a, b] = tangent();
  const cam = P0.clone().multiplyScalar(1.07).add(a.clone().multiplyScalar(-0.16)).add(b.clone().multiplyScalar(-0.1)).add(shake(t, 0.0008 + 0.0015 * k));
  const from = P0.clone().multiplyScalar(1.14).add(a.clone().multiplyScalar(0.07)).add(b.clone().multiplyScalar(0.05));
  const to = P0.clone().multiplyScalar(1.0);
  const rp = from.clone().lerp(to, k * k * 0.9);
  const dir = to.clone().sub(from).normalize();
  const heat = sm(k * 2);
  return (<>
    <Cam pos={cam} look={rp.clone().lerp(P0, 0.5)} fov={48} up={P0} />
    <SpaceLight /><Stars /><Earth t={t} spin={0} />
    <Rock pos={rp} scale={0.004} rot={t * 2} heat={heat} />
    <Trail head={rp} dir={dir} len={0.03 + 0.07 * heat} rad={0.003 + 0.002 * heat} k={0.3 + heat} />
    <Glow pos={rp} size={0.015 + 0.03 * heat} color="#ffd27a" k={0.6 + 2.5 * heat} />
  </>);
};
const PlanImpact: React.FC<{ lt: number; t: number }> = ({ lt, t }) => {
  const ti = t - IMPACT_T;
  const [a, b] = tangent();
  const cam = P0.clone().multiplyScalar(1.85).add(a.clone().multiplyScalar(0.35)).add(b.clone().multiplyScalar(-0.45)).add(shake(t, ti > 0 ? 0.01 * Math.exp(-ti * 1.2) : 0));
  const pre = ti < 0;
  const fb = pre ? 0 : 1 - Math.exp(-ti * 1.6);
  return (<>
    <Cam pos={cam} look={P0.clone().multiplyScalar(0.92)} fov={36} />
    <SpaceLight /><Stars /><Earth t={t} spin={0} />
    {pre && (() => { const from = P0.clone().multiplyScalar(1.25).add(a.clone().multiplyScalar(0.12)); const rp = from.lerp(P0, cl(1 + ti / 1.25)); return <><Glow pos={rp} size={0.04} color="#ffcf7a" k={3} /><Trail head={rp} dir={P0.clone().sub(from).normalize()} len={0.12} rad={0.008} k={1} /></>; })()}
    {!pre && <>
      <Glow pos={P0.clone().multiplyScalar(1.01)} size={0.08 + 0.35 * fb} color="#fff0c8" k={3 * Math.exp(-ti * 0.6) + 0.6} nd />
      <Cap th={0.02 + 0.07 * fb} color="#ff7a2a" k={2.2} />
      <CapRing th={0.05 + 0.55 * cl(ti / 3.5) ** 0.8} w={0.012} color="#ffffff" k={1.6 * Math.exp(-ti * 0.45)} />
      <CapRing th={0.03 + 0.3 * cl(ti / 3.5) ** 0.8} w={0.02} color="#ff9a4a" k={1.4 * Math.exp(-ti * 0.5)} r={1.01} />
      {/* boule de feu : gaz qui montent, gonflent et refroidissent */}
      {Array.from({ length: 70 }, (_, i) => {
        const ang = hash(i * 1.7) * Math.PI * 2, rr = Math.sqrt(hash(i * 2.3)), up = hash(i * 3.9);
        const h = (0.015 + 0.16 * up) * fb, sp = (0.02 + 0.07 * rr) * fb * (1 - 0.4 * up);
        const p = P0.clone().multiplyScalar(1 + h).add(a.clone().multiplyScalar(Math.cos(ang) * sp)).add(b.clone().multiplyScalar(Math.sin(ang) * sp));
        const u = cl(ti / 3.2 + up * 0.35);
        return <Puff key={'f' + i} pos={p} size={(0.03 + 0.07 * fb) * (0.7 + 0.6 * hash(i * 5.1))} color={fireCol(u)} k={1.6 + 2 * Math.exp(-ti * 0.8)} op={0.55 * (1 - 0.6 * cl((ti - 2.5) / 2))} add v={i} rot={i + ti * (hash(i) - 0.5)} nd />;
      })}
      {/* champignon de fumée : colonne puis chapeau qui s'étale */}
      {Array.from({ length: 60 }, (_, i) => {
        const cap = i >= 22, gr = cl((ti - 0.4) / 3.6), ang = hash(i * 4.4) * Math.PI * 2;
        const h = cap ? 0.12 + 0.12 * gr + 0.03 * hash(i * 2.2) : 0.02 + 0.2 * gr * hash(i * 6.6);
        const sp = cap ? (0.04 + 0.1 * gr) * Math.sqrt(hash(i * 8.8)) : 0.02 + 0.015 * hash(i);
        const p = P0.clone().multiplyScalar(1 + h).add(a.clone().multiplyScalar(Math.cos(ang) * sp)).add(b.clone().multiplyScalar(Math.sin(ang) * sp));
        return <Puff key={'s' + i} pos={p} size={(cap ? 0.07 : 0.05) + 0.05 * gr} color={hash(i * 9) > 0.5 ? '#6a4a3a' : '#3a2c28'} op={0.9 * cl((ti - 0.4) / 1.2)} v={i + 1} rot={i * 0.7} nd />;
      })}
      {/* éjectas : traînées incandescentes */}
      {Array.from({ length: 140 }, (_, i) => {
        const ang = hash(i) * Math.PI * 2, el = 0.35 + 0.6 * hash(i + 5), sp = 0.1 + 0.25 * hash(i + 8);
        const d = a.clone().multiplyScalar(Math.cos(ang) * Math.cos(el)).add(b.clone().multiplyScalar(Math.sin(ang) * Math.cos(el))).add(P0.clone().multiplyScalar(Math.sin(el)));
        const at = (tt: number) => P0.clone().add(d.clone().multiplyScalar(sp * tt)).add(P0.clone().multiplyScalar(-0.012 * tt * tt));
        const kk = 1.8 * Math.exp(-ti * 0.35), col = i % 3 ? '#ff8a3a' : '#ffe0a0';
        return <React.Fragment key={'e' + i}>{[0, 0.06, 0.12, 0.18].map((dt, j) => <Glow key={j} pos={at(Math.max(0, ti - dt))} size={0.009 * (1 - j * 0.2)} color={col} k={kk * (1 - j * 0.22)} nd />)}</React.Fragment>;
      })}
    </>}
  </>);
};
const PlanCratere: React.FC<{ lt: number; t: number }> = ({ lt, t }) => {
  const [a, b] = tangent();
  const k = lt / 4.1;
  const cam = P0.clone().multiplyScalar(1.045 - 0.008 * k).add(a.clone().multiplyScalar(-0.07 + 0.02 * k)).add(b.clone().multiplyScalar(-0.035)).add(shake(t, 0.0008 * (1 - k)));
  return (<>
    <Cam pos={cam} look={P0} fov={46} up={P0} />
    <SpaceLight /><Earth t={t} spin={0} />
    <LavaCap th={0.0157} k={1.6 + 0.2 * Math.sin(t * 3)} />
    <Cap th={0.005} color="#ffd080" k={2.4} r={1.001} />
    {/* panaches : feu au fond, fumée épaisse qui monte du cratère */}
    {Array.from({ length: 40 }, (_, i) => {
      const ang = hash(i * 2.7) * Math.PI * 2, r = 0.014 * Math.sqrt(hash(i * 3.1)), h = 0.001 + ((hash(i * 5.3) * 0.03 + lt * 0.004) % 0.03);
      const p = P0.clone().multiplyScalar(1 + h).add(a.clone().multiplyScalar(Math.cos(ang) * r)).add(b.clone().multiplyScalar(Math.sin(ang) * r));
      const u = h / 0.03;
      return u < 0.25 ? null : <Puff key={'p' + i} pos={p} size={0.004 + 0.008 * u} color="#6a4a3e" op={0.7 * (1 - u)} v={i} rot={i + lt * 0.2} />;
    })}
    <CapRing th={0.0175} w={0.003} color="#ffb060" k={2.2} r={1.0012} />
    {/* rideau d'éjectas et fumée */}
    {Array.from({ length: 90 }, (_, i) => {
      const ang = (i / 90) * Math.PI * 2, r = 0.0157 + 0.02 * ((hash(i) + lt * 0.12) % 1), h = 0.004 + 0.02 * hash(i + 4) * (0.5 + lt * 0.3);
      const p = P0.clone().multiplyScalar(1 + h).add(a.clone().multiplyScalar(Math.cos(ang) * r)).add(b.clone().multiplyScalar(Math.sin(ang) * r));
      return i % 4 ? <Puff key={i} pos={p} size={0.005 + 0.004 * hash(i + 2)} color="#5a4034" op={0.55} v={i} rot={i} /> : <Glow key={i} pos={p} size={0.0012 + 0.001 * hash(i + 2)} color="#ffb060" k={2} />;
    })}
  </>);
};
// ---------- tsunami ----------
const Ocean: React.FC<{ t: number; wz: number }> = ({ t, wz }) => {
  const geo = useMemo(() => { const g = new THREE.PlaneGeometry(900, 900, 240, 300).rotateX(-Math.PI / 2); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); return g; }, []);
  const p = geo.attributes.position as THREE.BufferAttribute, col = geo.attributes.color as THREE.BufferAttribute;
  const deep = new THREE.Color('#0b3442'), lit = new THREE.Color('#3cc4c0'), foam = new THREE.Color('#eaf6f4'), tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    let y = Math.sin(x * 0.08 + t * 1.3) * 0.4 + Math.sin(z * 0.11 - t * 1.7) * 0.5 + Math.sin((x + z) * 0.21 + t * 2.3) * 0.2 + Math.sin(x * 0.6 - z * 0.4 + t * 4) * 0.12;
    const d = z - wz;
    const wall = 62 * Math.exp(-(((d + 6) / 14) ** 2)) * (d < 6 ? 1 : Math.exp(-(((d - 6) / 5) ** 2)));
    const rough = wall * 0.06 * (Math.sin(x * 0.35 + t * 3) + Math.sin(x * 0.9 - t * 5) * 0.5);   // la crête se brise
    y += wall + rough + (d > 0 ? -6 * Math.exp(-d / 30) : 0);
    p.setY(i, y);
    const face = cl(wall / 50), top = cl((wall - 44) / 12) + cl((d + 2) / 8) * face * 0.6;
    const streak = 0.5 + 0.5 * Math.sin(x * 0.5 + y * 0.3 + hash(Math.floor(x)) * 3);
    tmp.copy(deep).lerp(lit, face * 0.85).lerp(foam, cl(top * (0.6 + 0.6 * streak)) + (d > 0 && d < 40 ? 0.25 * Math.exp(-d / 12) * streak : 0));
    col.setXYZ(i, tmp.r, tmp.g, tmp.b);
  }
  p.needsUpdate = true; col.needsUpdate = true; geo.computeVertexNormals();
  return <mesh geometry={geo} position={[0, 0, -300]}><meshStandardMaterial vertexColors roughness={0.12} metalness={0.15} emissive="#0c4a50" emissiveIntensity={0.55} /></mesh>;
};
const PlanTsunami: React.FC<{ lt: number; t: number }> = ({ lt, t }) => {
  const wz = lerp(-280, 92, (lt / 4.7) ** 1.25);
  return (<>
    <Cam pos={V(0, 7 + Math.sin(t * 3) * 0.2, 125).add(shake(t, 0.25 * cl(lt / 4)))} look={V(0, 24, -40)} fov={62} near={0.5} />
    <color attach="background" args={['#3a2a2a']} />
    <fog attach="fog" args={['#33454a', 220, 900]} />
    <hemisphereLight args={['#ffb38a', '#1a1414', 1.0]} />
    <directionalLight position={[-200, 120, -400]} intensity={2.2} color="#ffb070" />
    <Ocean t={t} wz={wz + 300} />
    {/* écume sur la crête */}
    {Array.from({ length: 110 }, (_, i) => <Puff key={i} pos={[(i / 110 - 0.5) * 760 + 4 * Math.sin(t + i), 56 + 14 * hash(i) + lt * 2 * hash(i + 5), wz - 4 + hash(i + 1) * 10]} size={26 + 26 * hash(i + 2)} color="#e8f2f2" op={0.75} v={i} rot={i + t * 0.3 * (hash(i) - 0.5)} />)}
    {Array.from({ length: 50 }, (_, i) => <Puff key={'m' + i} pos={[(i / 50 - 0.5) * 800, 78 + 18 * hash(i + 9), wz - 14 - hash(i + 3) * 20]} size={70 + 40 * hash(i + 4)} color="#c8d6d8" op={0.35} v={i + 2} rot={i} />)}
    {Array.from({ length: 160 }, (_, i) => { const ph = (hash(i * 3) + lt * 0.8) % 1; return <Glow key={'g' + i} pos={[(hash(i) - 0.5) * 700, 60 + 30 * ph - 40 * ph * ph, wz + 4 + 30 * ph]} size={1.6} color="#ffffff" k={0.9} />; })}
    {/* rivage : sable, immeubles bas, palmiers */}
    <Glow pos={[-120, 40, -600]} size={700} color="#ff7a3a" k={1.2} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.8, 130]}><planeGeometry args={[900, 70]} /><meshStandardMaterial color="#8a7a62" roughness={1} /></mesh>
    {Array.from({ length: 14 }, (_, i) => <mesh key={i} position={[(i % 2 ? 1 : -1) * (45 + (i >> 1) * 28 + hash(i) * 10), 9 + hash(i + 3) * 8, 112 - (i >> 1) * 3]}><boxGeometry args={[22, 18 + hash(i + 3) * 16, 14]} /><meshStandardMaterial color="#2a2426" /></mesh>)}
    <Palm p={[-14, 112]} h={11} lean={0.2} seed={2} /><Palm p={[16, 108]} h={9} lean={0.25} rot={2} seed={5} /><Palm p={[-30, 104]} h={10} lean={0.15} rot={1} seed={8} />
  </>);
};
// ---------- dinosaures ----------
function dinoShape(kind: 'long' | 'theropode') {
  const s = new THREE.Shape();
  if (kind === 'long') {   // grand herbivore à long cou
    s.moveTo(-6, 3); s.quadraticCurveTo(-9, 3.4, -12, 2.2); s.quadraticCurveTo(-9, 3.9, -5, 4.6); s.quadraticCurveTo(-1, 6.2, 3, 5.2);
    s.quadraticCurveTo(5, 6.5, 6.5, 10); s.quadraticCurveTo(7.2, 11.6, 8.6, 11.2); s.lineTo(8.8, 10.6); s.quadraticCurveTo(7.4, 10.4, 7.2, 8.5);
    s.quadraticCurveTo(6.6, 5.4, 4.6, 3.6); s.lineTo(4.4, 0); s.lineTo(3.2, 0); s.lineTo(3.1, 2.4); s.lineTo(-3.6, 2.4); s.lineTo(-3.8, 0); s.lineTo(-5, 0); s.lineTo(-5.2, 2.7); s.lineTo(-6, 3);
  } else {                 // bipède carnivore
    s.moveTo(-5, 3.4); s.quadraticCurveTo(-2, 4.4, 0.5, 4.6); s.quadraticCurveTo(2, 5.6, 2.8, 6.2); s.lineTo(4.6, 6.1); s.lineTo(4.7, 5.4); s.lineTo(3.2, 5.0);
    s.quadraticCurveTo(2.4, 4.4, 1.6, 3.6); s.lineTo(1.0, 3.2); s.lineTo(1.2, 0); s.lineTo(0.4, 0); s.lineTo(0.2, 2.6); s.lineTo(-0.8, 2.8); s.lineTo(-1.2, 0); s.lineTo(-2, 0); s.lineTo(-1.8, 3.0); s.lineTo(-5, 3.4);
  }
  return new THREE.ShapeGeometry(s, 12);
}
const PlanDinos: React.FC<{ lt: number; t: number }> = ({ lt, t }) => {
  const g1 = useMemo(() => dinoShape('long'), []), g2 = useMemo(() => dinoShape('theropode'), []);
  const black = useMemo(() => new THREE.MeshBasicMaterial({ color: '#120a0a', side: THREE.DoubleSide }), []);
  const flashT = 4.8, ft = lt - flashT;
  const met = cl((lt - 2.6) / 2.2);
  return (<>
    <Cam pos={V(lerp(-6, 4, lt / 7), 3.2, 40)} look={V(0, 9, -60)} fov={55} near={0.5} />
    <color attach="background" args={['#3b1a22']} />
    <mesh scale={[900, 900, 900]}><sphereGeometry args={[1, 32, 16]} /><meshBasicMaterial side={THREE.BackSide} fog={false} map={useMemo(() => { const cv = document.createElement('canvas'); cv.width = 4; cv.height = 128; const c = cv.getContext('2d')!; const gr = c.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#1d0f2e'); gr.addColorStop(0.4, '#7a2a4a'); gr.addColorStop(0.49, '#ff8a4a'); gr.addColorStop(0.52, '#ffc070'); gr.addColorStop(1, '#2a1410'); c.fillStyle = gr; c.fillRect(0, 0, 4, 128); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; return tx; }, [])} /></mesh>
    <fog attach="fog" args={['#7a3a3a', 80, 600]} />
    <hemisphereLight args={['#ff9a7a', '#2a1a10', 0.9]} />
    <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[2000, 2000]} /><meshStandardMaterial color="#2a2216" roughness={1} /></mesh>
    {/* volcan au loin */}
    <mesh position={[-160, 30, -420]}><coneGeometry args={[110, 70, 9]} /><meshStandardMaterial color="#1a1212" /></mesh>
    {/* troupeau en silhouette */}
    {[[-30, -90, 1.3, 0], [8, -120, 1.0, 1], [40, -150, 1.6, 2]].map(([x, z, s, i]) => (
      <mesh key={i} geometry={g1} material={black} position={[x - lt * 1.2, Math.abs(Math.sin(lt * 1.5 + i)) * 0.15, z]} scale={s} />
    ))}
    <mesh geometry={g2} material={black} position={[-2 + lt * 2.2, Math.abs(Math.sin(lt * 4)) * 0.2, 8]} scale={1.35} />
    <mesh geometry={g2} material={black} position={[-14 + lt * 2.0, Math.abs(Math.sin(lt * 4 + 1)) * 0.2, 2]} scale={1.1} />
    {[[-40, -30], [30, -50], [62, -20], [-70, -80]].map(([x, z], i) => <Palm key={i} p={[x, z]} h={10 + i * 2} lean={0.15} rot={i} seed={i} />)}
    {/* l'astéroïde traverse le ciel puis l'éclair à l'horizon */}
    {met > 0 && ft < 0 && (() => { const p = V(lerp(-220, 70, met), lerp(260, 30, met), -420); return <><Glow pos={p} size={30} color="#fff0c0" k={3} /><Trail head={p} dir={V(290, -230, 0)} len={160} rad={7} k={1} /></>; })()}
    {ft > 0 && <><Glow pos={[70, 20, -430]} size={200 + 700 * cl(ft / 2)} color="#fff4d8" k={3 * Math.exp(-ft * 0.8) + 0.5} /><mesh position={[70, 0, -430]}><sphereGeometry args={[30 + 120 * cl(ft / 2.2), 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshBasicMaterial color={new THREE.Color('#ff7a3a').multiplyScalar(2)} toneMapped={false} transparent opacity={0.8} /></mesh>
      {Array.from({ length: 40 }, (_, i) => { const g = cl(ft / 2.2), cap = i > 14, ang = hash(i) * 6.28; const r = cap ? (40 + 160 * g) * Math.sqrt(hash(i + 3)) : 20 * hash(i + 3); const y = cap ? 120 + 160 * g + 30 * hash(i + 5) : 40 + 220 * g * hash(i + 7);
        return <Puff key={i} pos={[70 + Math.cos(ang) * r, y, -430 + Math.sin(ang) * r * 0.3]} size={90 + 80 * g} color={fireCol(0.3 + 0.5 * g + 0.2 * hash(i))} add k={1.5} op={0.6} v={i} rot={i} />; })}</>}
  </>);
};
// ---------- sonde qui dévie l'astéroïde ----------
const PlanSonde: React.FC<{ lt: number; t: number }> = ({ lt, t }) => {
  const hit = 2.0, ht = lt - hit;
  const ast = V(0, 0, 0);
  const probe = V(lerp(6, 0.7, cl(lt / hit)), lerp(2.2, 0.25, cl(lt / hit)), lerp(4, 0.5, cl(lt / hit)));
  const bend = cl(ht / 2.5);
  const path = (k: number, b: number) => V(lerp(-14, 14, k), 2.5 * Math.sin(k * 2.2) * b + lerp(-3, 3, k) * 0.2, -6);
  return (<>
    <Cam pos={V(3.2, 1.4, 5.5).add(shake(t, ht > 0 ? 0.05 * Math.exp(-ht * 2) : 0))} look={V(0, 0, 0)} fov={40} />
    <SpaceLight /><Stars />
    <group position={[-30, -8, -60]}><Earth t={t} /></group>
    <Rock pos={ast} scale={1} rot={t * 0.1} seed={9} />
    {ht < 0 && <group position={probe.toArray()} rotation={[0, -0.9, 0.2]}>
      <mesh><boxGeometry args={[0.22, 0.22, 0.26]} /><meshStandardMaterial color="#c9b37a" metalness={0.6} roughness={0.35} /></mesh>
      {[-1, 1].map((sd) => <mesh key={sd} position={[0.75 * sd, 0, 0]}><boxGeometry args={[1.2, 0.02, 0.28]} /><meshStandardMaterial color="#1c2a5a" metalness={0.4} roughness={0.3} /></mesh>)}
      <mesh position={[0, 0.17, 0]} rotation={[0, 0, 0]}><cylinderGeometry args={[0.1, 0.02, 0.08, 16]} /><meshStandardMaterial color="#dddddd" /></mesh>
    </group>}
    {ht >= 0 && <>
      <Glow pos={[0.7, 0.25, 0.5]} size={0.6 + 3 * cl(ht / 0.6)} color="#fff2d0" k={3 * Math.exp(-ht * 2.2) + 0.2} />
      {Array.from({ length: 80 }, (_, i) => { const d = V(hash(i) - 0.3, hash(i + 1) - 0.4, hash(i + 2) - 0.2).normalize(); return <Glow key={i} pos={V(0.7, 0.25, 0.5).add(d.multiplyScalar(ht * (0.6 + hash(i + 3))))} size={0.06} color="#ffcf9a" k={Math.exp(-ht * 0.8)} />; })}
    </>}
    {/* trajectoire : avant (rouge, vers la Terre) puis après (cyan, déviée) */}
    {Array.from({ length: 60 }, (_, i) => { const k = i / 60; return <mesh key={'r' + i} position={path(k, 0).toArray()}><sphereGeometry args={[0.035, 6, 4]} /><meshBasicMaterial color={new THREE.Color('#ff3a3a').multiplyScalar(2)} toneMapped={false} transparent opacity={1 - bend * 0.7} /></mesh>; })}
    {bend > 0 && Array.from({ length: 60 }, (_, i) => { const k = i / 60; return k > 0.5 && k < 0.5 + bend * 0.5 ? <mesh key={'c' + i} position={path(k, 1).toArray()}><sphereGeometry args={[0.04, 6, 4]} /><meshBasicMaterial color={new THREE.Color('#2ee6ff').multiplyScalar(2.5)} toneMapped={false} /></mesh> : null; })}
  </>);
};
// ---------- plans dans le quartier ----------
const MOODS: Record<string, Mood> = {
  seisme: { sky: [[0, '#1a1020'], [0.38, '#4a2030'], [0.47, '#ff6a2a'], [0.52, '#ffb060'], [1, '#2a1410']], bg: '#2a1418', fog: ['#5a2a24', 60, 380], hemi: ['#ff9a6a', '#2a1810', 1.1], sun: [[-45, 14, -120], 1.6, '#ff8a4a'] },
  debris: { sky: [[0, '#120406'], [0.35, '#4a0e10'], [0.46, '#c22a12'], [0.52, '#ff7a1a'], [1, '#1a0806']], bg: '#2a0a08', fog: ['#5a1a10', 40, 300], hemi: ['#ff6a3a', '#200a06', 1.2], sun: [[-45, 10, -120], 2.0, '#ff5a2a'] },
  gel: { sky: [[0, '#2a2a30'], [0.45, '#55565c'], [0.52, '#6e6c6a'], [1, '#2a2a2c']], bg: '#3a3a40', fog: ['#5a5a60', 20, 160], hemi: ['#9aa4b8', '#2a2a30', 0.85], sun: [[-45, 25, -120], 0.35, '#c8d0e0'] },
};
const QPlan: React.FC<{ name: string; lt: number; t: number }> = ({ name, lt, t }) => {
  setHQ(true);
  const quake = name === 'seisme' ? 0.06 * (0.4 + 0.6 * Math.abs(Math.sin(lt * 1.7))) : 0;
  const sh = shake(t, quake);
  const pose = name === 'seisme'
    ? { pos: [-1 + sh.x, 1.65 + sh.y, 2 + sh.z] as [number, number, number], yaw: -0.55 + sh.x * 0.5, pitch: 0.12 + sh.y * 0.3, roll: sh.z * 0.6, fov: 62, pr: 1 }
    : name === 'debris'
      ? { pos: [-6.5, 1.6, 3.5] as [number, number, number], yaw: 0.25, pitch: 0.08 + 0.3 * sm(lt / 7), fov: 62, pr: 1 }
      : { pos: [-6.5, 1.6, 3.5 - lt * 0.15] as [number, number, number], yaw: 0.25, pitch: 0.06, fov: 58, pr: 1 };
  const mood = MOODS[name];
  return (
    <Scene t={name === 'gel' ? -60 : t} pose={pose} dawn={name !== 'gel'} mood={mood}>
      {[[-9.2, -21], [-9.2, -30], [-16.8, -30], [2, -14], [6, -27], [-3, 4.5], [5.5, 4.2]].map(([x, z], i) => <Palm key={i} p={[x, z]} h={8 + (i % 3) * 1.6} lean={0.1 + (i % 4) * 0.04 + (name === 'seisme' ? 0.03 * Math.sin(t * 9 + i) : 0)} rot={i * 1.7} seed={i} />)}
      {name === 'seisme' && <Glow pos={[-40, 20, -260]} size={260} color="#ff6a2a" k={1.2 + 0.4 * Math.sin(t * 7)} />}
      {name === 'debris' && <>
        {Array.from({ length: 26 }, (_, i) => {             // pluie de débris incandescents
          const per = 1.6 + hash(i) * 1.8, ph = ((lt + hash(i + 1) * per) % per) / per;
          const x0 = -120 + hash(i + 2) * 240, z0 = -60 - hash(i + 3) * 200;
          const p = V(x0 + 60 * ph, 160 - 170 * ph, z0 + 30 * ph);
          return <group key={i}><Glow pos={p} size={6 + 6 * hash(i + 4)} color="#ffd08a" k={2.5} /><Trail head={p} dir={V(60, -170, 30)} len={40} rad={1.6} k={1} /></group>;
        })}
        {[[-80, -200], [60, -240], [140, -160], [-160, -150]].map(([x, z], i) => <React.Fragment key={'f' + i}>
          <Glow pos={[x, 8, z]} size={110 + 25 * Math.sin(t * 5 + i)} color="#ff5a1a" k={1.2} />
          {Array.from({ length: 14 }, (_, j) => { const u = (hash(j * 3 + i) + lt * 0.18) % 1; return <Puff key={j} pos={[x + 20 * (hash(j + i * 7) - 0.5) + 30 * u, 6 + 120 * u, z]} size={40 + 90 * u} color={u < 0.25 ? fireCol(0.4 + u * 2) : '#1e1412'} add={u < 0.25} k={u < 0.25 ? 2 : 1} op={u < 0.25 ? 0.7 : 0.8 * (1 - u)} v={j + i} rot={j} />; })}
        </React.Fragment>)}
        {Array.from({ length: 70 }, (_, i) => { const y = ((hash(i) * 12 + lt * (1 + hash(i + 1))) % 12); return <Glow key={'e' + i} pos={[-14 + hash(i + 2) * 18 + Math.sin(t + i) * 0.4, y, -4 - hash(i + 3) * 18]} size={0.18} color="#ffb060" k={2} />; })}
      </>}
      {name === 'gel' && Array.from({ length: 260 }, (_, i) => {   // cendres qui tombent
        const y = 14 - ((hash(i) * 14 + lt * (0.8 + 0.6 * hash(i + 1))) % 14);
        return <mesh key={i} position={[-14 + hash(i + 2) * 20 + Math.sin(t * 0.7 + i) * 0.5, y, -2 - hash(i + 3) * 16]}><sphereGeometry args={[0.035, 5, 4]} /><meshBasicMaterial color="#d0cdc8" /></mesh>;
      })}
    </Scene>
  );
};

// ---------- sous-titres ----------
type Cap = { a: number; b: number; words: { t: string; a: number; b: number; hot: boolean }[] };
const Captions: React.FC<{ t: number }> = ({ t }) => {
  const c = (CAPS as Cap[]).find((x) => t >= x.a && t < x.b);
  if (!c) return null;
  const lt = t - c.a;
  const pop = 1 + 0.12 * Math.exp(-lt * 18);
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-start', alignItems: 'center', paddingTop: 1180 }}>
      <div style={{ maxWidth: 940, textAlign: 'center', transform: `scale(${pop})`, lineHeight: 1.08 }}>
        {c.words.map((w, i) => {
          const on = t >= w.a - 0.03;
          const cur = t >= w.a - 0.03 && t < w.b + 0.05;
          const col = w.hot ? '#ffb020' : '#ffffff';
          return (
            <span key={i} style={{
              display: 'inline-block', margin: '4px 16px', fontFamily: 'Inter, sans-serif', fontWeight: 900, fontSize: w.t.match(/\d/) ? 104 : 86,
              color: col, opacity: on ? 1 : 0.35, letterSpacing: -1,
              transform: `translateY(${cur ? -6 : 0}px) scale(${cur ? 1.08 : 1})`,
              WebkitTextStroke: '3px #000', paintOrder: 'stroke fill',
              textShadow: `0 6px 0 #000, 0 0 24px ${w.hot ? 'rgba(255,140,0,0.6)' : 'rgba(0,0,0,0.6)'}`,
            }}>{w.t}</span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const Asteroide: React.FC = () => {
  const frame = useCurrentFrame();
  const tr = frame / AST_FPS, t = warp(tr);
  const idx = PLANS.findIndex(([, a, b]) => t >= a && t < b);
  const [name, a, b] = PLANS[Math.max(0, idx)];
  const lt = t - a;
  // transitions : coupe sur noir très brève, flash blanc à l'impact, fondu final
  const edge = Math.min(lt, b - t);
  const dip = edge < 0.08 ? 1 - edge / 0.08 : 0;
  const flash = t > IMPACT_T - 0.05 && t < IMPACT_T + 0.6 ? Math.exp(-(t - IMPACT_T) * 6) * (t > IMPACT_T ? 1 : 0) : 0;
  const dinoFlash = name === 'dinos' && lt > 4.8 ? Math.exp(-(lt - 4.8) * 4) : 0;
  const hit = name === 'sonde' && lt > 2.0 ? Math.exp(-(lt - 2.0) * 5) : 0;
  const fadeIn = Math.min(1, t / 0.3), fadeOut = Math.min(1, (AST_DUR - tr) / 0.9);
  const space = ['espace', 'poursuite', 'entree', 'impact', 'cratere', 'hiver', 'terre'].includes(name);
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <AbsoluteFill style={{ opacity: fadeIn * fadeOut }}>
        <ThreeCanvas width={W} height={H} gl={{ antialias: true, powerPreference: 'high-performance' }}>
          {space && name !== 'hiver' && name !== 'terre' && name === 'espace' && <PlanEspace lt={lt} t={t} />}
          {name === 'poursuite' && <PlanPoursuite lt={lt} t={t} />}
          {name === 'entree' && <PlanEntree lt={lt} t={t} />}
          {name === 'impact' && <PlanImpact lt={lt} t={t} />}
          {name === 'cratere' && <PlanCratere lt={lt} t={t} />}
          {name === 'tsunami' && <PlanTsunami lt={lt} t={t} />}
          {name === 'hiver' && <><Cam pos={V(Math.sin(lt * 0.08) * 2.7, 0.5, Math.cos(lt * 0.08) * 2.7)} look={V(0, 0, 0)} fov={40} /><SpaceLight k={lerp(1, 0.35, sm(lt / 4))} /><Stars /><Earth t={t} ash={sm(lt / 4.5)} dim={lerp(1, 0.6, sm(lt / 5))} /></>}
          {name === 'terre' && <><Cam pos={V(Math.sin(1 + lt * 0.06) * 2.9, 0.35, Math.cos(1 + lt * 0.06) * 2.9)} look={V(0, 0.1, 0)} fov={38} /><SpaceLight /><Stars /><Earth t={t} />
            <Lune /></>}
          {name === 'dinos' && <PlanDinos lt={lt} t={t} />}
          {name === 'sonde' && <PlanSonde lt={lt} t={t} />}
          {['seisme', 'debris', 'gel'].includes(name) && <QPlan name={name} lt={lt} t={t} />}
          <EffectComposer multisampling={4}>
            <Bloom luminanceThreshold={0.75} luminanceSmoothing={0.2} intensity={1.1} mipmapBlur />
            <Noise opacity={0.035} />
            <Vignette offset={0.28} darkness={0.7} />
          </EffectComposer>
        </ThreeCanvas>
        {/* teintes d'ambiance */}
        {name === 'entree' && <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 40%, rgba(255,120,40,0.0), rgba(255,90,20,0.25))', opacity: sm(lt / 2.5) }} />}
        {name === 'gel' && <AbsoluteFill style={{ backgroundColor: '#8a96a8', mixBlendMode: 'saturation', opacity: 0.6 }} />}
        {name === 'dinos' && <div style={{ position: 'absolute', top: 210, left: 0, right: 0, textAlign: 'center', fontFamily: 'Inter, sans-serif', fontWeight: 900, fontSize: 64, color: '#ffd9a0', letterSpacing: 4, textShadow: '0 4px 12px #000', opacity: sm(lt / 0.6) * (1 - sm((lt - 6.4) / 0.4)) }}>− 66 000 000 ANS</div>}
        {name === 'sonde' && <div style={{ position: 'absolute', top: 210, left: 0, right: 0, textAlign: 'center', fontFamily: 'Inter, sans-serif', fontWeight: 900, fontSize: 58, color: '#bff6ff', letterSpacing: 4, textShadow: '0 4px 12px #000', opacity: sm(lt / 0.6) }}>MISSION DART · 2022</div>}
        <Captions t={tr} />
      </AbsoluteFill>
      <AbsoluteFill style={{ backgroundColor: '#000', opacity: dip * 0.85 }} />
      <AbsoluteFill style={{ backgroundColor: '#fff', opacity: Math.min(1, flash + dinoFlash * 0.8 + hit * 0.6) }} />
    </AbsoluteFill>
  );
};
