// « Et si les océans disparaissaient ? » — TikTok 9:16 (rendu 1440x2560, agrandi en 4K), ~64 s, sans musique.
// Globe : vraie bathymétrie ETOPO1 (NOAA) et Blue Marble (NASA) ; le niveau de la mer descend en accéléré.
// Plans au sol : plage qui se vide, Manche à pied, dorsale, Mauna Kea, fosse des Mariannes, désert, plancton, retour de l'eau.
// Sous-titres et compteurs placés dans la zone sûre TikTok (hors onglets en haut, boutons à droite, légende en bas).
import React, { useMemo, useState } from 'react';
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette, Noise } from '@react-three/postprocessing';
import * as THREE from 'three';
import CAPS from './ocean_captions.json';
import TERR from './ocean_terrains.json';

export const OC_FPS = 30;
export const OC_DUR = 64.5;
export const OC_W = 1440, OC_H = 2560;
const U = OC_W / 1080;                         // échelle des éléments d'interface (pensés en 1080 px)
const sm = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
function hash(i: number) { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); }

// ---------- découpage (secondes, voix décalée de 0,3 s) ----------
const PLANS: [string, number, number][] = [
  ['globe1', 0, 5.6], ['plage', 5.6, 12.2], ['bering', 12.2, 17.1], ['manche', 17.1, 20.3], ['marche', 20.3, 23.8],
  ['dorsale', 23.8, 27.6], ['crete', 27.6, 31.0], ['mauna', 31.0, 37.4], ['fosse', 37.4, 42.8], ['secglobe', 42.8, 47.0],
  ['desert', 47.0, 51.4], ['plancton', 51.4, 58.1], ['retour', 58.1, OC_DUR],
];
// niveau de la mer (m sous le niveau actuel), en fonction du temps
const LEVEL: [number, number][] = [[0, 0], [5.6, 0], [12.2, 18], [16.2, 52], [17.1, 62], [19.9, 122], [23.8, 150], [24.6, 400], [27.6, 4100],
  [31.0, 4600], [37.4, 6200], [42.4, 11000], [58.6, 11000], [63.2, 0], [OC_DUR, 0]];
const level = (t: number) => { for (let i = 1; i < LEVEL.length; i++) { const [t1, l1] = LEVEL[i], [t0, l0] = LEVEL[i - 1]; if (t <= t1) return lerp(l0, l1, t1 === t0 ? 1 : sm((t - t0) / (t1 - t0)) * 0.5 + 0.5 * (t - t0) / (t1 - t0)); } return 0; };

// ---------- textures ----------
const texCache: Record<string, THREE.Texture> = {};
function useTex(paths: string[]) {
  const missing = paths.filter((p) => !texCache[p]);
  const [handle] = useState(() => (missing.length ? delayRender('textures') : null));
  useMemo(() => {
    let n = missing.length;
    for (const p of missing) {
      texCache[p] = new THREE.TextureLoader().load(staticFile(p), () => { if (--n === 0 && handle !== null) continueRender(handle); }, undefined, () => { if (--n === 0 && handle !== null) continueRender(handle); });
      texCache[p].colorSpace = p.includes('profondeur') ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      texCache[p].anisotropy = 8;
    }
  }, []);
  return paths.map((p) => texCache[p]);
}
const canvasTex = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, srgb = true) => {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
let _glow: THREE.Texture | null = null;
const glowTex = () => _glow ?? (_glow = canvasTex(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }, false));
const _puff: THREE.Texture[] = [];
function puffTex(v: number) {
  v = ((v % 4) + 4) % 4; if (_puff[v]) return _puff[v];
  return (_puff[v] = canvasTex(256, 256, (c) => {
    for (let i = 0; i < 140; i++) {
      const a = hash(i * 3.1 + v * 97) * 6.283, r = Math.pow(hash(i * 5.7 + v * 13), 0.7) * 78, R = 10 + 46 * hash(i * 1.3 + v * 7), x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r;
      const g = c.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, `rgba(255,255,255,${0.05 + 0.16 * hash(i * 2.9 + v)})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
    }
    c.globalCompositeOperation = 'destination-in'; const m = c.createRadialGradient(128, 128, 25, 128, 128, 128); m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = m; c.fillRect(0, 0, 256, 256);
  }, false));
}
const Glow: React.FC<{ pos: [number, number, number] | THREE.Vector3; size: number; color: string; k?: number; op?: number }> = ({ pos, size, color, k = 1, op = 1 }) => (
  <sprite position={Array.isArray(pos) ? pos : pos.toArray()} scale={[size, size, 1]}>
    <spriteMaterial map={glowTex()} color={new THREE.Color(color).multiplyScalar(k)} transparent opacity={op} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} />
  </sprite>
);
const Puff: React.FC<{ pos: [number, number, number]; size: number; color: string; op?: number; v?: number; rot?: number; fog?: boolean }> = ({ pos, size, color, op = 1, v = 0, rot = 0, fog = true }) => (
  <sprite position={pos} scale={[size, size, 1]}>
    <spriteMaterial map={puffTex(v)} color={color} transparent opacity={cl(op)} depthWrite={false} rotation={rot} fog={fog} />
  </sprite>
);

// ---------- caméra ----------
const Cam: React.FC<{ pos: THREE.Vector3; look: THREE.Vector3; fov?: number; up?: THREE.Vector3; near?: number; far?: number; exp?: number }> = ({ pos, look, fov = 40, up, near = 0.001, far = 4000, exp = 1 }) => {
  const { camera, gl } = useThree();
  gl.setPixelRatio(1); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = exp;
  const c = camera as THREE.PerspectiveCamera;
  c.position.copy(pos); c.up.copy(up ?? V(0, 1, 0)); c.lookAt(look); c.fov = fov; c.near = near; c.far = far; c.updateProjectionMatrix();
  return null;
};

// ---------- globe ----------
// point du globe pour une latitude / longitude (même convention que SphereGeometry + texture équirectangulaire)
const ll = (lat: number, lon: number, r = 1) => {
  const phi = ((lon + 180) / 360) * Math.PI * 2, th = ((90 - lat) / 180) * Math.PI;
  return V(-r * Math.cos(phi) * Math.sin(th), r * Math.cos(th), r * Math.sin(phi) * Math.sin(th));
};
const Globe: React.FC<{ lvl: number; dry?: number; salt?: number; clouds?: number; sun: THREE.Vector3; t: number }> = ({ lvl, dry = 0, salt = 0, clouds = 1, sun, t }) => {
  const [day, floor, depth, cl2] = useTex(['ocean/jour.jpg', 'ocean/fond.jpg', 'ocean/profondeur.png', 'terre/earth_clouds_rgba.png']);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { day: { value: day }, floorTex: { value: floor }, depth: { value: depth }, sun: { value: V(1, 0, 0) }, lvl: { value: 0 }, dry: { value: 0 }, salt: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vW; void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform sampler2D day; uniform sampler2D floorTex; uniform sampler2D depth; uniform vec3 sun; uniform float lvl; uniform float dry; uniform float salt;
      varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main(){
        vec3 n=normalize(vN); float l=dot(n,sun); float lit=smoothstep(-0.12,0.25,l)*0.95+0.05;
        float q=texture2D(depth,vUv).r; float d=q*q*11000.;
        vec3 land=texture2D(day,vUv).rgb; vec3 fl=texture2D(floorTex,vUv).rgb;
        // continents qui s'assèchent : la végétation devient sable et roche
        float lum=dot(land,vec3(0.3,0.55,0.15)); vec3 sand=vec3(0.78,0.6,0.4)*(0.55+0.9*lum);
        land=mix(land,sand,dry*smoothstep(-0.02,0.12,land.g-max(land.r,land.b)*0.9+0.08));
        vec3 c;
        if(d<1.){ c=land; }
        else if(d>lvl){
          float h=d-lvl; float sh=exp(-h/45.)*0.7;
          vec3 deep=mix(vec3(0.02,0.07,0.16),vec3(0.03,0.12,0.24),exp(-h/2500.));
          c=mix(deep,vec3(0.12,0.55,0.62),sh*0.85);
          c=mix(c, fl*0.8, sh*0.35);
          vec3 v=normalize(cameraPosition-vW); vec3 hv=normalize(v+sun); float sp=max(dot(n,hv),0.); c+=vec3(1.,0.95,0.85)*(pow(sp,600.)*0.5+pow(sp,40.)*0.06);
        } else {
          float e=lvl-d; float wet=exp(-e/(lvl*0.05+12.));
          c=fl*(1.-0.45*wet);
          float s=salt*smoothstep(1500.,4000.,d)*(0.6+0.4*fract(sin(dot(floor(vUv*900.),vec2(12.9,78.2)))*43758.));
          c=mix(c,vec3(0.86,0.84,0.8)*(0.75+0.25*dot(fl,vec3(1.))),s*0.75);
          c=mix(c,vec3(0.35,0.55,0.6),wet*0.25);
        }
        gl_FragColor=vec4(c*lit*1.1,1.);
      }`,
  }), [day, floor, depth]);
  mat.uniforms.sun.value.copy(sun); mat.uniforms.lvl.value = lvl; mat.uniforms.dry.value = dry; mat.uniforms.salt.value = salt;
  const cmat = useMemo(() => new THREE.MeshLambertMaterial({ map: cl2, transparent: true, depthWrite: false }), [cl2]);
  cmat.opacity = 0.8 * clouds;
  const atm = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { sun: { value: V(1, 0, 0) }, k: { value: 1 } }, transparent: true, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 w=modelMatrix*vec4(position,1.); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 sun; uniform float k; varying vec3 vN; varying vec3 vV; void main(){ float f=pow(clamp(1.0-abs(dot(vN,vV)),0.,1.),3.0); float s=smoothstep(-0.3,0.4,dot(vN,sun)); gl_FragColor=vec4(vec3(0.35,0.62,1.0)*f*1.7*k*s,f*k*s); }`,
  }), []);
  atm.uniforms.sun.value.copy(sun); atm.uniforms.k.value = lerp(1, 0.75, dry);
  return (
    <group>
      <mesh material={mat}><sphereGeometry args={[1, 256, 192]} /></mesh>
      {clouds > 0.01 && <mesh material={cmat} rotation={[0, t * 0.01, 0]}><sphereGeometry args={[1.006, 128, 96]} /></mesh>}
      <mesh material={atm}><sphereGeometry args={[1.05, 128, 96]} /></mesh>
    </group>
  );
};
const Stars: React.FC = () => {
  const g = useMemo(() => {
    const p: number[] = [], c: number[] = [];
    for (let i = 0; i < 3000; i++) { const u = hash(i) * 2 - 1, a = hash(i + 7) * 6.283, r = Math.sqrt(1 - u * u); p.push(r * Math.cos(a) * 900, u * 900, r * Math.sin(a) * 900); const b = 0.3 + 0.7 * hash(i + 3) ** 3; c.push(b, b, b); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return geo;
  }, []);
  return <points geometry={g}><pointsMaterial size={1.6} sizeAttenuation={false} vertexColors toneMapped={false} /></points>;
};
// plan sur le globe : caméra au-dessus d'un point, nord en haut
const GlobeShot: React.FC<{ lat: number; lon: number; alt: number; t: number; lvl: number; fov?: number; dry?: number; salt?: number; clouds?: number; tilt?: number }> = ({ lat, lon, alt, t, lvl, fov = 34, dry, salt, clouds, tilt = 0 }) => {
  const tgt = ll(lat, lon), pos = ll(lat - tilt, lon, 1 + alt);
  const north = ll(lat + 1, lon).sub(tgt).normalize();
  const sun = ll(lat + 12, lon - 35).normalize();
  return (<>
    <Cam pos={pos} look={tgt} fov={fov} up={north} />
    <Stars />
    <Globe lvl={lvl} dry={dry} salt={salt} clouds={clouds} sun={sun} t={t} />
  </>);
};

// ---------- terrains réels (km, hauteurs exagérées) ----------
type Terr = { h: number[]; n: number; km: number };
const SED: [number, string][] = [[-11000, '#3a3430'], [-6500, '#5a4c44'], [-4000, '#7a6656'], [-1500, '#96806a'], [-150, '#c2a982'], [0, '#8a7458'], [300, '#3a3430'], [1500, '#2a2624'], [3300, '#4a3e38'], [3850, '#8a7a70'], [4050, '#eef0f4']];
const sedCol = (z: number) => { for (let i = 1; i < SED.length; i++) if (z <= SED[i][0]) { const k = (z - SED[i - 1][0]) / (SED[i][0] - SED[i - 1][0]); return new THREE.Color(SED[i - 1][1]).lerp(new THREE.Color(SED[i][1]), cl(k)); } return new THREE.Color(SED[SED.length - 1][1]); };
let _rock: THREE.Texture | null = null;
const rockTex = () => { if (_rock) return _rock; _rock = canvasTex(512, 512, (c) => {
  c.fillStyle = '#c8c8c8'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { const x = hash(i) * 512, y = hash(i + 1) * 512, r = 2 + 18 * hash(i + 2) ** 3; const v = 120 + 135 * hash(i + 3); c.fillStyle = `rgba(${v},${v * 0.96},${v * 0.9},0.35)`; c.beginPath(); c.ellipse(x, y, r * 1.6, r, hash(i + 4) * 3, 0, 6.3); c.fill(); }
  
}); _rock.wrapS = _rock.wrapT = THREE.RepeatWrapping; _rock.repeat.set(36, 36); return _rock; };
const Terrain: React.FC<{ id: string; ex: number; salt?: number }> = ({ id, ex, salt = 0 }) => {
  const geo = useMemo(() => {
    const T = (TERR as Record<string, Terr>)[id]; const n = T.n;
    const g = new THREE.PlaneGeometry(T.km, T.km, n - 1, n - 1).rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute; const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const z = T.h[i]; p.setY(i, (z / 1000) * ex);
      const c = sedCol(z); const r = hash(i * 1.7) * 0.12 - 0.06; col[i * 3] = c.r * (1 + r); col[i * 3 + 1] = c.g * (1 + r); col[i * 3 + 2] = c.b * (1 + r);
    }
    g.computeVertexNormals();
    const nr = g.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const steep = 1 - nr.getY(i); const k = 1 - 0.55 * cl(steep * 2.2); col[i * 3] *= k; col[i * 3 + 1] *= k; col[i * 3 + 2] *= k * 1.02; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  }, [id, ex]);
  return <mesh geometry={geo}><meshStandardMaterial vertexColors map={rockTex()} bumpMap={rockTex()} bumpScale={1.5} roughness={0.95} metalness={0} /></mesh>;
};
const terrH = (id: string, x: number, z: number, ex: number) => {   // hauteur du terrain sous un point (km)
  const T = (TERR as Record<string, Terr>)[id]; const n = T.n;
  const i = cl(Math.round(((z / T.km) + 0.5) * (n - 1)), 0, n - 1), j = cl(Math.round(((x / T.km) + 0.5) * (n - 1)), 0, n - 1);
  return (T.h[i * n + j] / 1000) * ex;
};
const skyTex = (stops: [number, string][]) => canvasTex(4, 256, (c) => { const g = c.createLinearGradient(0, 0, 0, 256); stops.forEach(([k, s]) => g.addColorStop(k, s)); c.fillStyle = g; c.fillRect(0, 0, 4, 256); });
const Sky: React.FC<{ stops: [number, string][]; r?: number }> = ({ stops, r = 3000 }) => {
  const tx = useMemo(() => skyTex(stops), [JSON.stringify(stops)]);
  return <mesh scale={[r, r, r]}><sphereGeometry args={[1, 32, 24]} /><meshBasicMaterial map={tx} side={THREE.BackSide} fog={false} depthWrite={false} /></mesh>;
};
const SKY_DAY: [number, string][] = [[0, '#2f6fb8'], [0.38, '#8ab8e0'], [0.5, '#d9e6ee'], [0.52, '#c9b9a0'], [1, '#6a5a4a']];
// oiseaux (mouettes) : V qui battent des ailes
const Birds: React.FC<{ t: number; n: number; c: [number, number, number]; spread: number; s: number; col?: string }> = ({ t, n, c, spread, s, col = '#f4f4f4' }) => (
  <>{Array.from({ length: n }, (_, i) => {
    const a = t * (0.25 + 0.2 * hash(i)) + hash(i + 3) * 6.28, f = Math.sin(t * (9 + 4 * hash(i + 5)) + i) * 0.6;
    const x = c[0] + Math.cos(a) * spread * (0.5 + hash(i + 1)), z = c[2] + Math.sin(a) * spread * 0.6 * (0.5 + hash(i + 2)), y = c[1] + Math.sin(a * 2 + i) * spread * 0.08;
    return (
      <group key={i} position={[x, y, z]} rotation={[0, -a, 0]} scale={s}>
        <mesh rotation={[0, 0, f]} position={[0.5, 0, 0]}><boxGeometry args={[1, 0.04, 0.3]} /><meshStandardMaterial color={col} /></mesh>
        <mesh rotation={[0, 0, -f]} position={[-0.5, 0, 0]}><boxGeometry args={[1, 0.04, 0.3]} /><meshStandardMaterial color={col} /></mesh>
        <mesh><boxGeometry args={[0.18, 0.16, 0.6]} /><meshStandardMaterial color={col} /></mesh>
      </group>
    );
  })}</>
);
// nuages en accéléré
const Clouds: React.FC<{ t: number; n: number; y: number; speed: number; spread: number; size: number; col?: string; op?: number }> = ({ t, n, y, speed, spread, size, col = '#ffffff', op = 0.85 }) => (
  <>{Array.from({ length: n }, (_, i) => { const x = ((hash(i) * 2 * spread + t * speed * (0.7 + 0.6 * hash(i + 9))) % (2 * spread)) - spread; return <Puff key={i} pos={[x, y + hash(i + 2) * size * 0.3, -spread * 0.4 - hash(i + 4) * spread]} size={size * (0.6 + 0.8 * hash(i + 6))} color={col} op={op} v={i} rot={i} />; })}</>
);

// ---------- plage qui se vide (accéléré) ----------
const sandTex = () => canvasTex(512, 512, (c) => { c.fillStyle = '#c8b088'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${90 + 120 * hash(i)},${70 + 90 * hash(i + 1)},${40 + 60 * hash(i + 2)},0.25)`; c.fillRect(hash(i + 3) * 512, hash(i + 4) * 512, 2, 2); } for (let y = 0; y < 512; y += 9) { c.strokeStyle = 'rgba(90,70,40,0.18)'; c.lineWidth = 2; c.beginPath(); for (let x = 0; x <= 512; x += 16) c.lineTo(x, y + Math.sin(x * 0.05 + y) * 3); c.stroke(); } });
let _sand: THREE.Texture | null = null;
const Boat: React.FC<{ p: [number, number, number]; s?: number; heel?: number; col?: string; mast?: boolean; yaw?: number }> = ({ p, s = 1, heel = 0, col = '#f2f2f0', mast = true, yaw = 0 }) => (
  <group position={p} rotation={[0, yaw, heel]} scale={s}>
    <mesh position={[0, 0.45, 0]} scale={[1, 0.55, 1]}><sphereGeometry args={[1.2, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><meshStandardMaterial color={col} roughness={0.5} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, 0.48, 0]} scale={[1, 1, 3.2]}><cylinderGeometry args={[0.42, 0.42, 0.1, 24]} /><meshStandardMaterial color="#a07850" roughness={0.8} /></mesh>
    <mesh position={[0, 0.85, -0.6]}><boxGeometry args={[0.7, 0.55, 1.2]} /><meshStandardMaterial color="#eeeeea" /></mesh>
    {mast && <mesh position={[0, 3.3, 0.2]}><cylinderGeometry args={[0.04, 0.05, 5.2, 8]} /><meshStandardMaterial color="#d8d8d8" metalness={0.6} roughness={0.3} /></mesh>}
  </group>
);
const PlanPlage: React.FC<{ lt: number; t: number; lvl: number }> = ({ lt, t, lvl }) => {
  if (!_sand) { _sand = sandTex(); _sand.wrapS = _sand.wrapT = THREE.RepeatWrapping; _sand.repeat.set(40, 40); }
  const k = lt / 6.6;
  const wl = -lvl * 0.12;                          // la surface descend (m réels -> m de la scène, pente douce)
  const sunA = lerp(0.2, 2.6, k);                  // le soleil traverse le ciel (accéléré)
  const sunP = V(Math.cos(sunA) * 300, Math.sin(sunA) * 180 + 20, -400);
  const geo = useMemo(() => { const g = new THREE.PlaneGeometry(1200, 1200, 160, 160).rotateX(-Math.PI / 2); const p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, -Math.max(0, -z - 20) * 0.03 - Math.max(0, -z - 160) * 0.05 + Math.sin(x * 0.07) * 0.25 + Math.sin(z * 0.11 + x * 0.03) * 0.3 + (z > 30 ? (z - 30) * 0.06 : 0)); } g.computeVertexNormals(); return g; }, []);
  const shore = (y: number) => (y >= 0 ? 20 : -20 - (-y < 4.2 ? -y / 0.03 : 140 + (-y - 4.2) / 0.08));   // z où l'eau touche le sable
  const zs = shore(wl);
  return (<>
    <Cam pos={V(-8 + 4 * k, 4.5 + 1.5 * k, 6 - 3 * k)} look={V(4, -3, -55)} fov={55} near={0.3} exp={1.05} />
    <Sky stops={[[0, '#3a78c0'], [0.4, '#9cc6e8'], [0.5, '#f0e6d6'], [1, '#c0a888']]} />
    <fog attach="fog" args={['#cfe0ea', 150, 1100]} />
    <hemisphereLight args={['#cfe6ff', '#8a7050', 1.1]} />
    <directionalLight position={sunP.toArray()} intensity={2.6} color="#fff2dc" />
    <Glow pos={sunP.clone().multiplyScalar(4)} size={150} color="#fff4d0" k={1.4} />
    <mesh geometry={geo}><meshStandardMaterial map={_sand} color="#d8c4a0" roughness={0.95} /></mesh>
    {/* sable mouillé laissé par l'eau qui recule */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04 + wl * 0.0, (zs + 20) / 2 - 2]}><planeGeometry args={[1200, Math.max(0.1, 20 - zs)]} /><meshStandardMaterial color="#7e6a50" roughness={0.35} transparent opacity={0.55} /></mesh>
    {/* la mer */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, wl, zs - 600]}><planeGeometry args={[1400, 1200, 1, 1]} /><meshStandardMaterial color="#1f7f93" roughness={0.08} metalness={0.35} transparent opacity={0.92} /></mesh>
    {/* écume au bord */}
    {Array.from({ length: 60 }, (_, i) => <Puff key={i} pos={[(i / 60 - 0.5) * 220, wl + 0.3, zs - 1 + Math.sin(t * 2 + i) * 1.2]} size={5 + 4 * hash(i)} color="#ffffff" op={0.55} v={i} rot={i} />)}
    {/* port : ponton et bateaux qui s'échouent */}
    {Array.from({ length: 18 }, (_, i) => <mesh key={'pi' + i} position={[18, -3, 10 - i * 7]}><cylinderGeometry args={[0.25, 0.25, 12, 8]} /><meshStandardMaterial color="#5a4632" /></mesh>)}
    <mesh position={[18, 2.6, -50]}><boxGeometry args={[4, 0.35, 126]} /><meshStandardMaterial color="#8a6a48" roughness={0.9} /></mesh>
    {[[-6, -22, 0], [-16, -38, 1], [5, -52, 2], [14, -30, 3], [-26, -60, 4], [24, -70, 5], [-4, -85, 6]].map(([x, z, i]) => {
      const ground = -Math.max(0, -z - 20) * 0.03 - Math.max(0, -z - 160) * 0.05;
      const y = Math.max(wl - 0.4, ground + 0.15); const aground = wl - 0.4 < ground + 0.15;
      return <Boat key={i} p={[x, y + Math.sin(t * 2 + i) * (aground ? 0 : 0.15), z]} s={1.6 + 0.4 * hash(i)} heel={aground ? (hash(i + 3) > 0.5 ? 0.38 : -0.32) * cl((ground + 0.15 - wl + 0.4) * 2) : Math.sin(t * 1.5 + i) * 0.04} col={['#f2f2f0', '#d84a3a', '#2a5a9a', '#f2f2f0', '#e8c840', '#f2f2f0', '#3a3a3a'][i]} mast={i % 2 === 0} yaw={hash(i + 9) * 3} />;
    })}
    {/* poissons qui sautent dans les flaques, mouettes, promeneurs */}
    {Array.from({ length: 10 }, (_, i) => { const ph = (lt * 1.3 + hash(i) * 3) % 1; const x = -40 + hash(i + 1) * 80, z = zs + 8 + hash(i + 2) * 30; return ph < 0.4 ? <mesh key={'f' + i} position={[x, -Math.max(0, -z - 20) * 0.03 + 0.2 + Math.sin(ph / 0.4 * Math.PI) * 0.9, z]} rotation={[0, i, Math.sin(ph * 30)]}><sphereGeometry args={[0.25, 8, 6]} /><meshStandardMaterial color="#c8d0d8" metalness={0.8} roughness={0.25} /></mesh> : null; })}
    <Birds t={t} n={14} c={[0, 26, -20]} spread={40} s={0.9} />
    {Array.from({ length: 5 }, (_, i) => { const z = 10 - lt * (1.2 + 0.3 * i) * 3 - i * 6, x = -24 + i * 5; return (
      <group key={'h' + i} position={[x, -Math.max(0, -z - 20) * 0.03, z]}>
        <mesh position={[0, 0.85, 0]}><capsuleGeometry args={[0.22, 0.9, 4, 8]} /><meshStandardMaterial color={['#2a4a7a', '#c84a3a', '#e8e0d0', '#3a6a3a', '#202020'][i]} /></mesh>
        <mesh position={[0, 1.75, 0]}><sphereGeometry args={[0.17, 12, 8]} /><meshStandardMaterial color="#8a5a3a" /></mesh>
      </group>); })}
    <Clouds t={t} n={12} y={120} speed={40} spread={500} size={140} op={0.75} />
  </>);
};

// ---------- la Manche à pied ----------
const PlanMarche: React.FC<{ lt: number; t: number }> = ({ lt, t }) => {
  if (!_sand) { _sand = sandTex(); _sand.wrapS = _sand.wrapT = THREE.RepeatWrapping; _sand.repeat.set(40, 40); }
  const geo = useMemo(() => { const g = new THREE.PlaneGeometry(3000, 3000, 200, 200).rotateX(-Math.PI / 2); const p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, Math.sin(x * 0.02) * 1.5 + Math.sin(z * 0.013 + 1) * 2 + Math.sin((x + z) * 0.05) * 0.4); } g.computeVertexNormals(); return g; }, []);
  const cliffs = useMemo(() => { const g = new THREE.BoxGeometry(2600, 90, 60, 200, 12, 4); const p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (z > 0) p.setZ(i, z + Math.sin(x * 0.03) * 8 + Math.sin(x * 0.11) * 3 + hash(Math.floor(x)) * 3); p.setY(i, y + (y > 0 ? Math.sin(x * 0.006) * 14 : 0)); } g.computeVertexNormals(); return g; }, []);
  return (<>
    <Cam pos={V(-1 + lt * 0.3, 1.9, -10 - lt * 1.5)} look={V(2, 2, -300)} fov={46} near={0.3} exp={1.05} />
    <Sky stops={[[0, '#4a80c8'], [0.4, '#a6c8e6'], [0.5, '#e8eef0'], [1, '#9a8a70']]} />
    <fog attach="fog" args={['#d6e2ea', 120, 1300]} />
    <hemisphereLight args={['#d8ecff', '#8a7a5a', 1.15]} />
    <directionalLight position={[-300, 260, 120]} intensity={2.3} color="#fff4e4" />
    <mesh geometry={geo}><meshStandardMaterial map={_sand} color="#bfae8a" roughness={0.9} /></mesh>
    {/* flaques qui reflètent le ciel */}
    {Array.from({ length: 30 }, (_, i) => <mesh key={i} rotation={[-Math.PI / 2, 0, hash(i) * 3]} position={[(hash(i + 1) - 0.5) * 300, 2.2 + Math.sin((hash(i + 1) - 0.5) * 300 * 0.02) * 0.1 - 1.6, -20 - hash(i + 2) * 500]}><circleGeometry args={[3 + 10 * hash(i + 3), 24]} /><meshStandardMaterial color="#9ec4e0" roughness={0.05} metalness={0.6} /></mesh>)}
    {/* falaises blanches de Douvres au loin */}
    <mesh geometry={cliffs} position={[0, 40, -620]}><meshStandardMaterial color="#ecebe4" map={rockTex()} bumpMap={rockTex()} bumpScale={3} roughness={0.9} /></mesh>
    <mesh position={[0, 86, -650]}><boxGeometry args={[2600, 4, 80]} /><meshStandardMaterial color="#5a7a3a" /></mesh>
    {/* épave échouée */}
    <group position={[60, 1, -160]} rotation={[0.1, 0.7, 0.25]}>
      <mesh scale={[1, 0.6, 4]}><sphereGeometry args={[8, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><meshStandardMaterial color="#6a3a2a" roughness={0.9} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 4, -6]}><boxGeometry args={[7, 6, 10]} /><meshStandardMaterial color="#7a5040" roughness={0.9} /></mesh>
      <mesh position={[0, 11, -2]}><cylinderGeometry args={[1.2, 1.4, 8, 12]} /><meshStandardMaterial color="#4a2a20" /></mesh>
    </group>
    {/* randonneurs qui marchent vers l'Angleterre */}
    {Array.from({ length: 9 }, (_, i) => { const z = -16 - i * 4.5 - lt * 1.5 - hash(i) * 3, x = -5 + hash(i + 2) * 10, st = Math.sin(t * 7 + i * 2); return (
      <group key={'p' + i} position={[x, 0.6 + Math.abs(st) * 0.05, z]}>
        <mesh position={[0, 0.95, 0]}><capsuleGeometry args={[0.24, 0.8, 4, 8]} /><meshStandardMaterial color={['#c84a3a', '#2a4a7a', '#e8c040', '#3a6a3a', '#7a3a8a', '#202020', '#e86a2a', '#3a8ac0', '#a0a0a0'][i]} /></mesh>
        <mesh position={[0, 1.15, 0.28]}><boxGeometry args={[0.4, 0.5, 0.22]} /><meshStandardMaterial color="#3a3a3a" /></mesh>
        <mesh position={[0, 1.78, 0]}><sphereGeometry args={[0.17, 12, 8]} /><meshStandardMaterial color="#9a6a4a" /></mesh>
        <mesh position={[0.12, 0.25, st * 0.2]}><capsuleGeometry args={[0.08, 0.5, 4, 6]} /><meshStandardMaterial color="#2a2a3a" /></mesh>
        <mesh position={[-0.12, 0.25, -st * 0.2]}><capsuleGeometry args={[0.08, 0.5, 4, 6]} /><meshStandardMaterial color="#2a2a3a" /></mesh>
      </group>); })}
    <Birds t={t} n={10} c={[10, 30, -120]} spread={50} s={1.2} />
    <Clouds t={t} n={14} y={260} speed={18} spread={900} size={260} op={0.7} />
  </>);
};

// ---------- plans sur les terrains réels ----------
const PlanTerrain: React.FC<{ id: string; lt: number; t: number; dur: number }> = ({ id, lt, t, dur }) => {
  const k = lt / dur;
  if (id === 'crete') {             // survol de la dorsale : vallée du rift
    const ex = 12; const x = lerp(-150, 40, k), z = lerp(140, -20, k);
    const y = Math.max(terrH('dorsale', x, z, ex), terrH('dorsale', x + 40, z - 60, ex)) + 30;
    return (<>
      <Cam pos={V(x, y, z)} look={V(x + 70, y - 40, z - 100)} fov={62} near={0.05} exp={1.1} />
      <Sky stops={SKY_DAY} r={1800} /><fog attach="fog" args={['#c8d6e0', 120, 900]} />
      <hemisphereLight args={['#dceaff', '#6a5a4a', 1.0]} /><directionalLight position={[-200, 45, 60]} intensity={3.4} color="#fff0dc" />
      <group position={[0, 0, 0]}><Terrain id="dorsale" ex={ex} /></group>
      {Array.from({ length: 24 }, (_, i) => <Puff key={i} pos={[x - 100 + hash(i) * 260 + lt * 8, y - 8 + hash(i + 1) * 4, z - 40 - hash(i + 2) * 260]} size={30 + 40 * hash(i + 3)} color="#d8c8b0" op={0.35} v={i} rot={i} />)}
      <Birds t={t} n={6} c={[x + 30, y, z - 60]} spread={30} s={0.5} col="#303030" />
    </>);
  }
  if (id === 'mauna') {             // Mauna Kea depuis le fond de l'océan à sec, la caméra monte
    const ex = 9; const ang = lerp(1.0, 1.25, k), r = lerp(430, 390, k);
    const peak = V((-155.47 + 155.4) / 4 * 420, 4.207 * ex, -(19.82 - 19.4) / 4 * 420);
    const cx = peak.x + Math.sin(ang) * r, cz = peak.z + Math.cos(ang) * r; const cam = V(cx, lerp(-44, -38, sm(k)), cz);
    return (<>
      <Cam pos={cam} look={V(peak.x, lerp(-14, -10, k), peak.z)} fov={32} near={0.05} exp={1.1} />
      <Sky stops={[[0, '#2a64b0'], [0.42, '#8ab8e0'], [0.5, '#e0e8ee'], [1, '#6a5a4a']]} r={1800} /><fog attach="fog" args={['#c6d4e0', 260, 1500]} />
      <hemisphereLight args={['#dceaff', '#5a4a3a', 1.0]} /><directionalLight position={[-200, 110, 160]} intensity={3.2} color="#fff0dc" />
      <Terrain id="hawaii" ex={ex} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -5.25 * ex - 0.3, 0]}><planeGeometry args={[4000, 4000]} /><meshStandardMaterial color="#5a4c44" map={rockTex()} roughness={1} /></mesh>
      {/* nuages accrochés aux flancs, neige au sommet */}
      {Array.from({ length: 30 }, (_, i) => { const a = hash(i) * 6.28, rr = 40 + 40 * hash(i + 1); return <Puff key={i} pos={[peak.x + Math.cos(a + t * 0.1) * rr * 1.4, 2 + 8 * hash(i + 2), peak.z + Math.sin(a + t * 0.1) * rr * 1.4]} size={40 + 40 * hash(i + 3)} color="#ffffff" op={0.4} v={i} rot={i} />; })}
      <Birds t={t} n={5} c={[peak.x + 20, 3, peak.z + 30]} spread={20} s={0.4} col="#202020" />
    </>);
  }
  // fosse des Mariannes : on descend le long de la paroi
  const ex = 2.0; const x = lerp(-120, 40, k), z = lerp(90, 30, k);
  const yb = terrH('fosse', x + 20, z - 20, ex);
  return (<>
    <Cam pos={V(x, lerp(-2, yb + 4, sm(k * 1.1)), z)} look={V(x + 40, lerp(-10, yb - 2, sm(k)), z - 60)} fov={60} near={0.05} exp={1.15} />
    <Sky stops={[[0, '#2a5ea8'], [0.42, '#80acd6'], [0.5, '#d6e0e8'], [1, '#3a3430']]} r={1800} /><fog attach="fog" args={['#b0c0cc', 90, 700]} />
    <hemisphereLight args={['#cfe0ff', '#3a3028', 0.9]} /><directionalLight position={[160, 120, 40]} intensity={3.2} color="#fff0dc" />
    <Terrain id="fosse" ex={ex} />
    {/* poussière qui tombe des parois, rayons de lumière */}
    {Array.from({ length: 40 }, (_, i) => { const ph = (hash(i) + lt * 0.15) % 1; return <Puff key={i} pos={[x - 40 + hash(i + 1) * 140, lerp(-4, yb, ph), z - 20 - hash(i + 2) * 120]} size={6 + 10 * ph} color="#a89880" op={0.35 * (1 - ph)} v={i} rot={i} />; })}
  </>);
};

// ---------- désert ----------
let _crack: THREE.Texture | null = null;
const crackTex = () => { if (_crack) return _crack; _crack = canvasTex(1024, 1024, (c) => {
  const S = 1024, pts = Array.from({ length: 90 }, (_, i) => [hash(i * 2.1) * S, hash(i * 3.7) * S]);
  const img = c.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {           // bords des cellules de Voronoï = fissures (largeur variable)
    let a = 1e9, b = 1e9, ia = 0; for (let k = 0; k < pts.length; k++) { const dx = Math.abs(pts[k][0] - x), dy = Math.abs(pts[k][1] - y); const dd = Math.min(dx, S - dx) ** 2 + Math.min(dy, S - dy) ** 2; if (dd < a) { b = a; a = dd; ia = k; } else if (dd < b) b = dd; }
    const e = Math.sqrt(b) - Math.sqrt(a), w = 2.2 + 1.5 * Math.sin(x * 0.05 + y * 0.03);
    const crack = 1 - Math.min(1, Math.max(0, (e - w * 0.5) / 1.5)), rim = Math.exp(-e / 10) * 0.18;
    const n = (hash(x * 0.37 + y * 913.1) - 0.5) * 18 + (hash(ia) - 0.5) * 30;
    const i4 = (y * S + x) * 4;
    img.data[i4] = (196 + n) * (1 - crack * 0.82) * (1 - rim); img.data[i4 + 1] = (166 + n) * (1 - crack * 0.85) * (1 - rim); img.data[i4 + 2] = (122 + n) * (1 - crack * 0.88) * (1 - rim); img.data[i4 + 3] = 255;
  }
  c.putImageData(img, 0, 0);
}); _crack.wrapS = _crack.wrapT = THREE.RepeatWrapping; _crack.repeat.set(150, 150); return _crack; };
const DeadTree: React.FC<{ p: [number, number, number]; s: number; seed: number }> = ({ p, s, seed }) => {
  const br = (d: number, len: number, rad: number, key: string): React.ReactNode => d > 3 ? null : (
    <group key={key}>
      <mesh position={[0, len / 2, 0]}><cylinderGeometry args={[rad * 0.65, rad, len, 6]} /><meshStandardMaterial color="#4a3a2e" roughness={1} /></mesh>
      {[0, 1, 2].slice(0, d === 0 ? 3 : 2).map((j) => <group key={j} position={[0, len * (0.7 + 0.25 * hash(seed + d * 7 + j)), 0]} rotation={[0.5 + 0.4 * hash(seed + j + d), j * 2.1 + hash(seed + d) * 2, 0.6 * (hash(seed + j * 3 + d) - 0.5)]}>{br(d + 1, len * 0.62, rad * 0.6, key + j)}</group>)}
    </group>);
  return <group position={p} scale={s}>{br(0, 3, 0.25, 'r')}</group>;
};
const PlanDesert: React.FC<{ lt: number; t: number }> = ({ lt, t }) => {
  const sunA = lerp(0.5, 2.7, lt / 4.4); const sunP = V(Math.cos(sunA) * 400, Math.sin(sunA) * 260 + 30, -300);
  return (<>
    <Cam pos={V(-4 + lt * 0.8, 3.2, 22 - lt * 1.2)} look={V(6, 3, -60)} fov={56} near={0.2} exp={1.1} />
    <Sky stops={[[0, '#5a8cc0'], [0.42, '#d8c8a8'], [0.5, '#f0d8b0'], [1, '#a08060']]} />
    <fog attach="fog" args={['#e0c8a0', 60, 900]} />
    <hemisphereLight args={['#ffe8c8', '#8a6a48', 1.1]} /><directionalLight position={sunP.toArray()} intensity={3.2} color="#fff0d0" />
    <Glow pos={sunP.clone().multiplyScalar(3)} size={420} color="#fff2c8" k={2.4} />
    <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[3000, 3000]} /><meshStandardMaterial map={crackTex()} bumpMap={crackTex()} bumpScale={2} color="#f0e0c8" roughness={1} /></mesh>
    {/* navire rouillé échoué dans le désert (comme sur l'ancienne mer d'Aral) */}
    <group position={[14, 0, -40]} rotation={[0.05, -0.6, 0.12]}>
      <mesh position={[0, 2, 0]} scale={[1, 0.5, 3.4]}><sphereGeometry args={[6, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><meshStandardMaterial color="#7a3a22" roughness={0.95} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 2.6, 0]} scale={[1, 1, 3.4]}><cylinderGeometry args={[5.9, 5.9, 0.4, 24]} /><meshStandardMaterial color="#5a3020" roughness={1} /></mesh>
      <mesh position={[0, 6, -8]}><boxGeometry args={[6, 6, 7]} /><meshStandardMaterial color="#8a5a3a" roughness={1} /></mesh>
      <mesh position={[0, 11, -9]}><cylinderGeometry args={[0.9, 1.1, 5, 12]} /><meshStandardMaterial color="#3a2218" /></mesh>
    </group>
    <DeadTree p={[-12, 0, -18]} s={2} seed={3} /><DeadTree p={[30, 0, -90]} s={3} seed={7} /><DeadTree p={[-40, 0, -140]} s={3.5} seed={11} />
    {/* tourbillon de poussière et sable soufflé */}
    {Array.from({ length: 36 }, (_, i) => { const u = (hash(i) + lt * 0.35) % 1; const a = i * 0.9 + t * 3; return <Puff key={i} pos={[-30 + Math.cos(a) * (2 + 10 * u) + lt * 4, 1 + 34 * u, -90 + Math.sin(a) * (2 + 10 * u)]} size={6 + 14 * u} color="#cdb08a" op={0.5 * (1 - u)} v={i} rot={a} />; })}
    {Array.from({ length: 40 }, (_, i) => <Puff key={'d' + i} pos={[((hash(i) * 400 + lt * 60) % 400) - 200, 1 + hash(i + 1) * 3, -10 - hash(i + 2) * 200]} size={10 + 14 * hash(i + 3)} color="#d8c0a0" op={0.3} v={i + 1} rot={i} />)}
    <Birds t={t} n={3} c={[0, 40, -100]} spread={30} s={1.4} col="#2a2018" />
  </>);
};

// ---------- plancton ----------
const PlanPlancton: React.FC<{ lt: number; t: number }> = ({ lt, t }) => {
  const drain = sm((lt - 2.2) / 3.8);                         // l'eau s'en va, le plancton s'éteint
  const surf = lerp(14, -10, drain);
  return (<>
    <Cam pos={V(Math.sin(t * 0.2) * 1.5, 0, 14 - lt * 0.6)} look={V(0, 0.5, 0)} fov={50} near={0.05} exp={1.2} />
    <color attach="background" args={[new THREE.Color('#031a2c').lerp(new THREE.Color('#1a140e'), drain)]} />
    <fog attach="fog" args={[new THREE.Color('#06304a').lerp(new THREE.Color('#2a2016'), drain), 4, 40]} />
    <ambientLight intensity={0.5} />
    {/* rayons de lumière depuis la surface */}
    {Array.from({ length: 7 }, (_, i) => <mesh key={'r' + i} position={[-8 + i * 2.8, surf - 9, -6 - hash(i) * 6]} rotation={[0, 0, 0.25 + 0.1 * Math.sin(t * 0.5 + i)]}><coneGeometry args={[1.2 + hash(i), 22, 16, 1, true]} /><meshBasicMaterial color="#6ad0ff" transparent opacity={0.07 * (1 - drain)} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} /></mesh>)}
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, surf, 0]}><planeGeometry args={[200, 200]} /><meshBasicMaterial color="#9ae0ff" transparent opacity={0.25 * (1 - drain)} side={THREE.DoubleSide} /></mesh>
    {/* plancton : diatomées et algues vertes lumineuses */}
    {Array.from({ length: 220 }, (_, i) => {
      const p: [number, number, number] = [(hash(i) - 0.5) * 22 + Math.sin(t * 0.3 + i) * 0.4, (hash(i + 1) - 0.5) * 16 + Math.sin(t * 0.4 + i * 2) * 0.3, -hash(i + 2) * 22 + 6];
      const alive = (1 - drain) * (p[1] < surf ? 1 : 0.15);
      const big = i < 30;
      return big
        ? <group key={i} position={p} rotation={[t * 0.3 + i, t * 0.2 + i, 0]}>
          <mesh><torusGeometry args={[0.16 + 0.1 * hash(i + 4), 0.025, 8, 24]} /><meshBasicMaterial color={new THREE.Color('#7cff9a').multiplyScalar(1.6 * alive + 0.1)} toneMapped={false} transparent opacity={0.85} /></mesh>
          <mesh><circleGeometry args={[0.15 + 0.1 * hash(i + 4), 24]} /><meshBasicMaterial color="#3aff8a" transparent opacity={0.25 * alive} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} /></mesh>
        </group>
        : <Glow key={i} pos={p} size={0.25 + 0.3 * hash(i + 5)} color={i % 3 ? '#6aff9a' : '#a8fff0'} k={1.6 * alive + 0.05} />;
    })}
    {/* bulles d'oxygène qui montent */}
    {Array.from({ length: 60 }, (_, i) => { const ph = (hash(i) + lt * 0.25) % 1; return <mesh key={'b' + i} position={[(hash(i + 3) - 0.5) * 18, -8 + 20 * ph, -hash(i + 4) * 14 + 4]}><sphereGeometry args={[0.06 + 0.08 * hash(i + 5), 10, 8]} /><meshStandardMaterial color="#dff6ff" transparent opacity={0.6 * (1 - drain)} roughness={0.05} metalness={0.2} /></mesh>; })}
    {Array.from({ length: 5 }, (_, i) => { const x = ((hash(i) * 30 + lt * (2 + i * 0.4)) % 30) - 15; return <mesh key={'p' + i} position={[x, -2 + i * 1.6, -6 - i * 2]} rotation={[0, Math.PI / 2, 0]} scale={[1, 0.5, 0.25]}><sphereGeometry args={[0.6, 16, 10]} /><meshStandardMaterial color="#b8c8d8" metalness={0.7} roughness={0.3} transparent opacity={1 - drain} /></mesh>; })}
  </>);
};

// ---------- interface (zone sûre TikTok) ----------
type Cap = { a: number; b: number; words: { t: string; a: number; b: number; hot: boolean }[] };
const Captions: React.FC<{ t: number }> = ({ t }) => {
  const c = (CAPS as Cap[]).find((x) => t >= x.a && t < x.b);
  if (!c) return null;
  const pop = 1 + 0.1 * Math.exp(-(t - c.a) * 18);
  // bloc centré à ~52 % de la hauteur, décalé vers la gauche pour laisser la colonne de boutons à droite
  return (
    <div style={{ position: 'absolute', left: 90 * U, right: 170 * U, top: 1010 * U, display: 'flex', justifyContent: 'center' }}>
      <div style={{ textAlign: 'center', transform: `scale(${pop})`, lineHeight: 1.08 }}>
        {c.words.map((w, i) => {
          const on = t >= w.a - 0.03, cur = on && t < w.b + 0.05;
          return (
            <span key={i} style={{
              display: 'inline-block', margin: `${3 * U}px ${11 * U}px`, fontFamily: 'Inter, sans-serif', fontWeight: 900, fontSize: (w.t.match(/\d/) ? 92 : 76) * U,
              color: w.hot ? '#5fe3ff' : '#ffffff', opacity: on ? 1 : 0.55, transform: `scale(${cur ? 1.08 : 1})`,
              WebkitTextStroke: `${9 * U}px #000`, paintOrder: 'stroke fill', textShadow: `0 ${5 * U}px ${14 * U}px rgba(0,0,0,0.7)`,
            }}>{w.t}</span>
          );
        })}
      </div>
    </div>
  );
};
const Pill: React.FC<{ children: React.ReactNode; color?: string; op?: number; top?: number }> = ({ children, color = '#5fe3ff', op = 1, top = 250 }) => (
  <div style={{ position: 'absolute', top: top * U, left: 90 * U, right: 170 * U, display: 'flex', justifyContent: 'center', opacity: op }}>
    <div style={{ background: 'rgba(0,10,20,0.55)', border: `${3 * U}px solid ${color}`, borderRadius: 18 * U, padding: `${10 * U}px ${26 * U}px`, fontFamily: 'Inter, sans-serif', fontWeight: 900, fontSize: 46 * U, color: '#fff', letterSpacing: 1, textShadow: '0 2px 8px #000', whiteSpace: 'nowrap' }}>{children}</div>
  </div>
);
const Label: React.FC<{ x: number; y: number; text: string; op: number }> = ({ x, y, text, op }) => (
  <div style={{ position: 'absolute', left: x * U, top: y * U, transform: 'translate(-50%,-50%)', opacity: op, fontFamily: 'Inter, sans-serif', fontWeight: 900, fontSize: 44 * U, letterSpacing: 6 * U, color: '#fff', WebkitTextStroke: `${6 * U}px #000`, paintOrder: 'stroke fill' }}>{text}</div>
);
const fmt = (m: number) => Math.round(m).toLocaleString('fr-FR').replace(/ | /g, ' ');

export const OceanVide: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / OC_FPS;
  const idx = PLANS.findIndex(([, a, b]) => t >= a && t < b);
  const [name, a, b] = PLANS[Math.max(0, idx)];
  const lt = t - a, dur = b - a;
  const lvl = level(t);
  const edge = Math.min(lt, b - t); const dip = edge < 0.1 ? 1 - edge / 0.1 : 0;
  const fadeIn = Math.min(1, t / 0.4), fadeOut = Math.min(1, (OC_DUR - t) / 0.9);
  const ret = name === 'retour' ? sm((lt - 0.4) / 4.6) : 0;
  let scene: React.ReactNode = null;
  if (name === 'globe1') scene = <GlobeShot lat={18} lon={lerp(-38, -30, lt / dur)} alt={lerp(2.6, 2.1, sm(lt / dur))} t={t} lvl={lvl} />;
  else if (name === 'plage') scene = <PlanPlage lt={lt} t={t} lvl={lvl} />;
  else if (name === 'bering') scene = <GlobeShot lat={63} lon={lerp(-176, -170, lt / dur)} alt={lerp(0.85, 0.7, sm(lt / dur))} t={t} lvl={lvl} fov={36} tilt={4} clouds={0} />;
  else if (name === 'manche') scene = <GlobeShot lat={50.3} lon={lerp(-1.5, 0, lt / dur)} alt={lerp(0.34, 0.28, sm(lt / dur))} t={t} lvl={lvl} fov={36} tilt={2} clouds={0} />;
  else if (name === 'marche') scene = <PlanMarche lt={lt} t={t} />;
  else if (name === 'dorsale') scene = <GlobeShot lat={28} lon={lerp(-44, -38, lt / dur)} alt={lerp(1.5, 0.75, sm(lt / dur))} t={t} lvl={lvl} tilt={8} />;
  else if (name === 'crete') scene = <PlanTerrain id="crete" lt={lt} t={t} dur={dur} />;
  else if (name === 'mauna') scene = <PlanTerrain id="mauna" lt={lt} t={t} dur={dur} />;
  else if (name === 'fosse') scene = <PlanTerrain id="fosse" lt={lt} t={t} dur={dur} />;
  else if (name === 'secglobe') scene = <GlobeShot lat={12} lon={lerp(5, 25, lt / dur)} alt={2.3} t={t} lvl={lvl} dry={sm(lt / 3.5)} salt={sm(lt / 3)} clouds={1 - sm(lt / 2.8)} />;
  else if (name === 'desert') scene = <PlanDesert lt={lt} t={t} />;
  else if (name === 'plancton') scene = <PlanPlancton lt={lt} t={t} />;
  else scene = <GlobeShot lat={20} lon={lerp(-60, -25, lt / dur)} alt={lerp(2.2, 2.6, sm(lt / dur))} t={t} lvl={lvl} dry={1 - ret} salt={1 - ret} clouds={ret} />;

  const showLvl = ['plage', 'bering', 'manche', 'marche', 'dorsale', 'crete', 'mauna', 'fosse'].includes(name) || (name === 'retour' && lvl > 5);
  const lab = (s: number) => cl((lt - s) / 0.5);
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <AbsoluteFill style={{ opacity: fadeIn * fadeOut }}>
        <ThreeCanvas width={OC_W} height={OC_H} gl={{ antialias: true, powerPreference: 'high-performance' }}>
          {scene}
          <EffectComposer multisampling={4}>
            <Bloom luminanceThreshold={0.8} luminanceSmoothing={0.2} intensity={0.8} mipmapBlur />
            <Noise opacity={0.03} />
            <Vignette offset={0.3} darkness={0.55} />
          </EffectComposer>
        </ThreeCanvas>
        {/* repères et compteurs, dans la zone sûre */}
        {showLvl && <Pill>NIVEAU DE LA MER : <span style={{ color: '#5fe3ff' }}>−{fmt(lvl)} m</span></Pill>}
        {name === 'bering' && <><Label x={300} y={700} text="ASIE" op={lab(1.5)} /><Label x={700} y={620} text="AMÉRIQUE" op={lab(1.5)} /></>}
        {name === 'manche' && <><Label x={520} y={560} text="ANGLETERRE" op={lab(0.8)} /><Label x={600} y={1330} text="FRANCE" op={lab(0.8)} /></>}
        {name === 'marche' && <Pill top={350} color="#ffd060" op={lab(0.6)}>FRANCE → ANGLETERRE À PIED</Pill>}
        {name === 'mauna' && (() => { const k2 = sm((lt - 1.2) / 2.5); return (
          <div style={{ position: 'absolute', top: 360 * U, left: 120 * U, display: 'flex', gap: 34 * U, alignItems: 'flex-end', height: 420 * U, opacity: cl((lt - 0.8) / 0.5), fontFamily: 'Inter, sans-serif', fontWeight: 900, color: '#fff', textShadow: '0 2px 8px #000' }}>
            {[['EVEREST', 8849, '#e8e8e8'], ['MAUNA KEA', 10210, '#5fe3ff']].map(([n, h, c]) => (
              <div key={n as string} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 * U }}>
                <div style={{ fontSize: 34 * U }}>{fmt((h as number) * k2)} m</div>
                <div style={{ width: 90 * U, height: (h as number) / 10210 * 330 * U * k2, background: c as string, borderRadius: 10 * U, boxShadow: '0 4px 14px rgba(0,0,0,0.6)' }} />
                <div style={{ fontSize: 28 * U }}>{n}</div>
              </div>))}
          </div>); })()}
        {name === 'plancton' && (() => { const o = lerp(100, 50, sm((lt - 2.2) / 3.8)); return (
          <div style={{ position: 'absolute', top: 260 * U, left: 140 * U, right: 220 * U, fontFamily: 'Inter, sans-serif', fontWeight: 900, color: '#fff', textShadow: '0 2px 8px #000', opacity: cl(lt / 0.5) }}>
            <div style={{ fontSize: 40 * U, marginBottom: 12 * U }}>PRODUCTION D'OXYGÈNE : {Math.round(o)} %</div>
            <div style={{ height: 34 * U, borderRadius: 17 * U, background: 'rgba(255,255,255,0.18)', border: `${3 * U}px solid #fff`, overflow: 'hidden' }}><div style={{ width: `${o}%`, height: '100%', background: o > 75 ? '#6aff9a' : '#ffb020' }} /></div>
          </div>); })()}
        <Captions t={t} />
      </AbsoluteFill>
      <AbsoluteFill style={{ backgroundColor: '#000', opacity: dip * 0.8 }} />
    </AbsoluteFill>
  );
};
