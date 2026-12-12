// « Et si une troisième guerre mondiale se déclenchait ? » — TikTok 9:16, 40 s, 30 i/s (rendu 1440x2560 x1,5 = 2160x3840).
// Scénario hypothétique. Seule piste audio : la voix Mark (ElevenLabs), décalée de 0,3 s.
// Globe : Blue Marble + Black Marble (NASA), frontières Natural Earth 1:50m (Crimée rattachée à l'Ukraine, frontière reconnue par l'ONU).
// Le globe three.js (caméra orthographique) et les tracés SVG (d3-geo, projection orthographique) partagent exactement la même projection.
import React, { useMemo, useState } from 'react';
import { AbsoluteFill, Img, continueRender, delayRender, staticFile, useCurrentFrame } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { geoOrthographic, geoPath, geoGraticule10, geoDistance } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import WORLD from './ww3_monde.json';
import CAPS from './ww3_captions.json';
import { Drapeau } from './Drapeaux';

export const WW_FPS = 30, WW_DUR = 40, WW_W = 1440, WW_H = 2560;
const U = WW_W / 1080;
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = (x: number) => { const k = cl(x); return k * k * (3 - 2 * k); };
const eio = (x: number) => { const k = cl(x); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const fade = (t: number, a: number, b: number, fi = 0.35, fo = 0.35) => cl((t - a) / fi) * cl((b - t) / fo);
const FONT = 'Inter, sans-serif';

// ---------- géographie ----------
type Feat = GeoJSON.Feature<GeoJSON.Geometry, { name: string }>;
const topo = WORLD as any;
const COUNTRIES = (feature(topo, topo.objects.countries) as any).features as Feat[];
const BY: Record<string, Feat> = {}; COUNTRIES.forEach((f) => { BY[f.properties.name] = f; });
const BORDERS = mesh(topo, topo.objects.countries, (a: any, b: any) => a !== b);
const COAST = mesh(topo, topo.objects.countries, (a: any, b: any) => a === b);
const GRAT = geoGraticule10();
const NATO = ['Albania', 'Belgium', 'Bulgaria', 'Canada', 'Croatia', 'Czechia', 'Denmark', 'Estonia', 'Finland', 'France', 'Germany', 'Greece', 'Hungary', 'Iceland', 'Italy',
  'Latvia', 'Lithuania', 'Luxembourg', 'Montenegro', 'Netherlands', 'North Macedonia', 'Norway', 'Poland', 'Portugal', 'Romania', 'Slovakia', 'Slovenia', 'Spain', 'Sweden',
  'Turkey', 'United Kingdom', 'United States of America', 'Greenland'];

// ---------- caméra : [t, lat, lon, échelle (px pour le rayon), cx, cy] ----------
type K = [number, number, number, number, number, number];
const CAM: K[] = [
  [0, 18, 5, 470, 700, 1160], [2.6, 24, -18, 560, 700, 1150], [5.0, 34, -48, 700, 700, 1150],
  [5.8, 38, -62, 760, 700, 1130], [9.6, 46, -40, 700, 700, 1130],
  [10.6, 50, 82, 700, 690, 1150], [12.7, 46, 92, 760, 690, 1150],
  [13.7, 50, 17, 2350, 680, 1120], [20.4, 50.5, 14, 2650, 680, 1120],
  [21.5, 31, 116, 1500, 680, 1120], [22.4, 27, 120, 1700, 680, 1120], [23.0, 25, 121.5, 2900, 680, 1080],
  [23.7, 25, 121.5, 2900, 680, 1080], [24.5, 34, 130, 2300, 650, 1100], [26.0, 35, 128, 2400, 650, 1100],
  [26.9, 26, 100, 1250, 690, 1150], [28.6, 27, 104, 1350, 690, 1150],
  [33.9, 44, 12, 640, 700, 1180], [35.4, 45, 18, 600, 700, 1180], [40, 42, 34, 300, 700, 1250],
];
function cam(t: number) {
  let i = 1; while (i < CAM.length - 1 && t > CAM[i][0]) i++;
  const a = CAM[i - 1], b = CAM[i];
  const k = eio((t - a[0]) / (b[0] - a[0]));
  return { lat: lerp(a[1], b[1], k), lon: lerp(a[2], b[2], k), s: Math.exp(lerp(Math.log(a[3]), Math.log(b[3]), k)), cx: lerp(a[4], b[4], k), cy: lerp(a[5], b[5], k) };
}
type Cam = ReturnType<typeof cam>;
const ll = (lat: number, lon: number, r = 1) => {
  const p = ((lon + 180) * Math.PI) / 180, l = (lat * Math.PI) / 180;
  return new THREE.Vector3(-Math.cos(p) * Math.cos(l) * r, Math.sin(l) * r, Math.sin(p) * Math.cos(l) * r);
};

// ---------- globe three.js ----------
const texCache: Record<string, THREE.Texture> = {};
function useTex(paths: string[]) {
  const missing = paths.filter((p) => !texCache[p]);
  const [handle] = useState(() => (missing.length ? delayRender('textures ww3') : null));
  const [, setN] = useState(0);
  useMemo(() => {
    if (!missing.length) return;
    let n = missing.length;
    missing.forEach((p) => new THREE.TextureLoader().load(staticFile(p), (tx) => {
      tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 16; tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter;
      texCache[p] = tx; if (--n === 0) { setN((x) => x + 1); if (handle !== null) setTimeout(() => continueRender(handle), 50); }
    }));
  }, []);
  return paths.map((p) => texCache[p]);
}
const VS = `varying vec2 vUv; varying vec3 vW; varying vec3 vV;
void main(){ vUv = uv; vW = normalize((modelMatrix*vec4(normal,0.)).xyz); vV = normalize(normalMatrix*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const FS = `uniform sampler2D day; uniform sampler2D night; uniform vec3 sun; uniform float gain; uniform float lights; uniform float amb;
varying vec2 vUv; varying vec3 vW; varying vec3 vV;
void main(){
  vec3 d = texture2D(day, vUv).rgb; vec3 n = texture2D(night, vUv).rgb;
  float l = dot(normalize(vW), sun); float dayAmt = smoothstep(-0.12, 0.3, l);
  float g = dot(d, vec3(0.3, 0.59, 0.11)); vec3 dg = mix(vec3(g), d, 0.6) * vec3(0.82, 0.94, 1.12);
  vec3 col = dg * gain * (amb + (1.0 - amb) * dayAmt);
  float city = n.r;
  col += vec3(1.0, 0.70, 0.38) * city * lights * (1.0 - 0.9 * dayAmt) * 2.2;
  float mu = clamp(vV.z, 0.0, 1.0);
  col *= 0.30 + 0.70 * pow(mu, 0.45);
  col += vec3(0.20, 0.45, 1.0) * pow(1.0 - mu, 3.0) * 0.55;
  gl_FragColor = vec4(col, 1.0);
}`;
const Globe: React.FC<{ c: Cam; sun: THREE.Vector3; gain: number; lights: number; amb: number }> = ({ c, sun, gain, lights, amb }) => {
  const { camera } = useThree();
  const [day, night] = useTex(['ww3/terre_jour.jpg', 'ww3/terre_nuit.jpg']);
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { day: { value: day }, night: { value: night }, sun: { value: new THREE.Vector3() }, gain: { value: 1 }, lights: { value: 1 }, amb: { value: 0.2 } } }), [day, night]);
  mat.uniforms.day.value = day; mat.uniforms.night.value = night; mat.uniforms.sun.value.copy(sun).normalize(); mat.uniforms.gain.value = gain; mat.uniforms.lights.value = lights; mat.uniforms.amb.value = amb;
  const cam = camera as THREE.OrthographicCamera;
  cam.left = -c.cx / c.s; cam.right = (WW_W - c.cx) / c.s; cam.top = c.cy / c.s; cam.bottom = -(WW_H - c.cy) / c.s;
  cam.near = 0.1; cam.far = 50; cam.zoom = 1;
  cam.position.copy(ll(c.lat, c.lon, 10)); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
  return <mesh material={mat}><sphereGeometry args={[1, 256, 128]} /></mesh>;
};

// ---------- surcouche vectorielle (même projection) ----------
type HL = { names: string[]; color: string; op: number; glow?: boolean };
const MapSVG: React.FC<{ c: Cam; hls: HL[]; draw: number; bOp: number; t: number }> = ({ c, hls, draw, bOp, t }) => {
  const proj = geoOrthographic().rotate([-c.lon, -c.lat, 0]).scale(c.s).translate([c.cx, c.cy]).clipAngle(90).precision(0.3);
  const path = geoPath(proj);
  const sw = Math.max(1.3, Math.min(3.2, c.s / 600)) ;
  return (
    <svg width={WW_W} height={WW_H} style={{ position: 'absolute', inset: 0 }}>
      <defs>
        <radialGradient id="halo" cx={c.cx} cy={c.cy} r={c.s * 1.09} gradientUnits="userSpaceOnUse">
          <stop offset={0.86} stopColor="#4aa0ff" stopOpacity={0} />
          <stop offset={0.915} stopColor="#5aa8ff" stopOpacity={0.35} />
          <stop offset={0.93} stopColor="#8cc4ff" stopOpacity={0.5} />
          <stop offset={1} stopColor="#4aa0ff" stopOpacity={0} />
        </radialGradient>
        <filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={6} /></filter>
      </defs>
      {c.s < 1200 && <circle cx={c.cx} cy={c.cy} r={c.s * 1.09} fill="url(#halo)" />}
      <path d={path(GRAT) || ''} fill="none" stroke="#9cc8ff" strokeOpacity={0.07} strokeWidth={1} />
      <path d={path(COAST as any) || ''} fill="none" stroke="#bfe0ff" strokeOpacity={0.28 * bOp} strokeWidth={sw * 0.8} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - draw} />
      {hls.filter((h) => h.op > 0.002).map((h, i) => {
        const d = h.names.map((n) => (BY[n] ? path(BY[n]) : '') || '').join(' ');
        return (<g key={i} opacity={h.op}>
          {h.glow !== false && <path d={d} fill="none" stroke={h.color} strokeWidth={sw * 7} strokeOpacity={0.55} filter="url(#glow)" />}
          <path d={d} fill={h.color} fillOpacity={0.30 + 0.06 * Math.sin(t * 5 + i)} stroke={h.color} strokeWidth={sw * 1.4} strokeLinejoin="round" />
        </g>);
      })}
      <path d={path(BORDERS as any) || ''} fill="none" stroke="#e8f2ff" strokeOpacity={0.55 * bOp} strokeWidth={sw} strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - draw} />
    </svg>
  );
};

// ---------- étiquettes ----------
const project = (c: Cam, lon: number, lat: number) => {
  const proj = geoOrthographic().rotate([-c.lon, -c.lat, 0]).scale(c.s).translate([c.cx, c.cy]);
  const vis = geoDistance([lon, lat], [c.lon, c.lat]) < Math.PI / 2 - 0.12;
  const p = proj([lon, lat]) || [0, 0];
  return { x: p[0], y: p[1], vis };
};
type Lab = { name: string; flag?: string; lon: number; lat: number; dx?: number; dy?: number; a: number; b: number; color: string; sub?: string; big?: boolean };
const Label: React.FC<{ l: Lab; c: Cam; t: number }> = ({ l, c, t }) => {
  const p = project(c, l.lon, l.lat);
  const op = fade(t, l.a, l.b, 0.3, 0.3) * (p.vis ? 1 : 0);
  if (op <= 0.001) return null;
  const k = sm((t - l.a) / 0.35);
  const dx = (l.dx ?? 0) * U, dy = (l.dy ?? -70) * U;
  const lx = p.x + dx, ly = p.y + dy;
  const fs = (l.big ? 50 : 40) * U, fh = (l.big ? 46 : 38) * U;
  return (
    <>
      <svg width={WW_W} height={WW_H} style={{ position: 'absolute', inset: 0, opacity: op }}>
        <line x1={p.x} y1={p.y} x2={lerp(p.x, lx, k)} y2={lerp(p.y, ly, k)} stroke="#fff" strokeOpacity={0.75} strokeWidth={2.2 * U} />
        <circle cx={p.x} cy={p.y} r={7 * U} fill={l.color} stroke="#fff" strokeWidth={2.5 * U} />
        <circle cx={p.x} cy={p.y} r={(8 + 26 * ((t * 1.2) % 1)) * U} fill="none" stroke={l.color} strokeOpacity={1 - ((t * 1.2) % 1)} strokeWidth={3 * U} />
      </svg>
      <div style={{ position: 'absolute', left: lx, top: ly, transform: `translate(-50%, -100%) scale(${0.85 + 0.15 * k})`, transformOrigin: '50% 100%', opacity: op * k }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 * U, padding: `${12 * U}px ${22 * U}px`, background: 'rgba(6,10,18,0.72)', border: `${2 * U}px solid rgba(255,255,255,0.18)`, borderLeft: `${7 * U}px solid ${l.color}`, borderRadius: 10 * U, boxShadow: `0 ${10 * U}px ${30 * U}px rgba(0,0,0,0.55)`, whiteSpace: 'nowrap' }}>
          {l.flag && <Drapeau code={l.flag} h={fh} t={t} id={`f${l.flag}${Math.round(l.a * 10)}`} />}
          <div>
            <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: fs, letterSpacing: 0.06 * fs, color: '#fff', lineHeight: 1 }}>{l.name}</div>
            {l.sub && <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 24 * U, letterSpacing: 2 * U, color: '#c9d6e8', marginTop: 6 * U }}>{l.sub}</div>}
          </div>
        </div>
      </div>
    </>
  );
};

// ---------- encarts d'information (zone sûre en haut) ----------
const Fact: React.FC<{ t: number; a: number; b: number; title: string; src?: string; color?: string; top?: number }> = ({ t, a, b, title, src, color = '#ff3b30', top = 270 }) => {
  const op = fade(t, a, b, 0.3, 0.3); if (op <= 0) return null;
  const k = sm((t - a) / 0.4);
  return (
    <div style={{ position: 'absolute', top: top * U, left: 70 * U, right: 190 * U, display: 'flex', justifyContent: 'center', opacity: op, transform: `translateY(${(1 - k) * -20 * U}px)` }}>
      <div style={{ background: 'rgba(8,10,16,0.78)', borderLeft: `${8 * U}px solid ${color}`, borderRadius: 8 * U, padding: `${16 * U}px ${26 * U}px`, boxShadow: `0 ${10 * U}px ${30 * U}px rgba(0,0,0,0.5)`, maxWidth: 820 * U }}>
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 38 * U, color: '#fff', letterSpacing: 1.5 * U, lineHeight: 1.15, clipPath: `inset(0 ${(1 - k) * 100}% 0 0)` }}>{title}</div>
        {src && <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 21 * U, color: '#9fb0c6', marginTop: 8 * U, letterSpacing: 1.5 * U }}>{src}</div>}
      </div>
    </div>
  );
};

// ---------- sous-titres (bas de l'image, hors zone légende / boutons TikTok) ----------
type Cap = { a: number; b: number; words: { t: string; a: number; b: number; hot: boolean }[] };
const Captions: React.FC<{ t: number }> = ({ t }) => {
  const c = (CAPS as Cap[]).find((x) => t >= x.a && t < x.b);
  if (!c) return null;
  const k = cl((t - c.a) / 0.12);
  return (
    <div style={{ position: 'absolute', left: 80 * U, right: 180 * U, top: 1150 * U, display: 'flex', justifyContent: 'center' }}>
      <div style={{ textAlign: 'center', lineHeight: 1.1, transform: `translateY(${(1 - k) * 18 * U}px) scale(${0.94 + 0.06 * k})`, opacity: k }}>
        {c.words.map((w, i) => {
          const on = t >= w.a - 0.04, cur = on && t < w.b + 0.05;
          return (
            <span key={i} style={{
              display: 'inline-block', margin: `${2 * U}px ${15 * U}px`, fontFamily: FONT, fontWeight: 900, fontSize: (/\d/.test(w.t) ? 86 : 72) * U, textTransform: 'uppercase',
              color: w.hot ? '#ff2d2d' : '#ffffff', opacity: on ? 1 : 0.5, transform: `scale(${cur ? 1.07 : 1})`,
              WebkitTextStroke: `${8 * U}px #000`, paintOrder: 'stroke fill', textShadow: `0 ${6 * U}px ${18 * U}px rgba(0,0,0,0.8)`,
            }}>{w.t}</span>
          );
        })}
      </div>
    </div>
  );
};

// ---------- montage photo (conséquences) ----------
type Shot = { f: string; a: number; b: number; title: string; fx: number; fy: number; z0: number; z1: number; dx: number; sub?: string; cont?: boolean };
const SHOTS: Shot[] = [
  { f: 'bourse', a: 28.45, b: 29.6, title: 'MARCHÉS FINANCIERS', fx: 0.5, fy: 0.5, z0: 1.18, z1: 1.04, dx: -30 },
  { f: 'port', a: 29.6, b: 30.3, title: 'ÉCHANGES COMMERCIAUX', fx: 0.08, fy: 0.5, z0: 1.05, z1: 1.2, dx: 25 },
  { f: 'cargo', a: 30.3, b: 30.95, title: 'ROUTES MARITIMES', fx: 0.5, fy: 0.5, z0: 1.15, z1: 1.03, dx: -20, sub: '80 % DU COMMERCE MONDIAL PASSE PAR LA MER (CNUCED)' },
  { f: 'avions', a: 30.95, b: 32.15, title: 'TRANSPORT AÉRIEN', fx: 0.5, fy: 0.5, z0: 1.04, z1: 1.16, dx: 20 },
  { f: 'ville', a: 32.15, b: 33.0, title: 'GRANDES MÉTROPOLES', fx: 0.5, fy: 0.5, z0: 1.22, z1: 1.14, dx: 0 },
  { f: 'ville', a: 33.0, b: 34.05, title: 'POPULATIONS CIVILES', fx: 0.5, fy: 0.5, z0: 1.14, z1: 1.03, dx: 0, cont: true, sub: '8,2 MILLIARDS D’HUMAINS (ONU, 2025)' },
];
const Chart: React.FC<{ k: number }> = ({ k }) => {
  const n = 60, pts: string[] = [];
  for (let i = 0; i <= n * k; i++) {
    const x = i / n, y = 0.28 + 0.06 * Math.sin(i * 1.7) + 0.035 * Math.sin(i * 4.3) + (x > 0.35 ? Math.pow((x - 0.35) / 0.65, 1.4) * 0.55 : -x * 0.08);
    pts.push(`${(80 + x * 1180) * 1},${(700 + y * 900)}`);
  }
  return (<svg width={WW_W} height={WW_H} style={{ position: 'absolute', inset: 0 }}>
    <defs><filter id="cg"><feGaussianBlur stdDeviation={8} /></filter></defs>
    <polyline points={pts.join(' ')} fill="none" stroke="#ff2d2d" strokeWidth={22} strokeOpacity={0.6} filter="url(#cg)" />
    <polyline points={pts.join(' ')} fill="none" stroke="#ff4a3d" strokeWidth={8} strokeLinejoin="round" />
    {Array.from({ length: 7 }, (_, i) => <line key={i} x1={80} x2={1260} y1={650 + i * 160} y2={650 + i * 160} stroke="#fff" strokeOpacity={0.08} strokeWidth={2} />)}
  </svg>);
};
const Montage: React.FC<{ t: number }> = ({ t }) => {
  const s = SHOTS.find((x) => t >= x.a && t < x.b); if (!s) return null;
  const k = (t - s.a) / (s.b - s.a), z = lerp(s.z0, s.z1, k);
  const flash = s.cont ? 0 : Math.max(0, 1 - (t - s.a) / 0.12);
  const dim = s.f === 'ville' ? lerp(1, 0.3, sm((t - 32.4) / 1.5)) : 1;
  const shake = s.cont ? 0 : Math.sin(t * 90) * 4 * Math.max(0, 1 - (t - s.a) / 0.25);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <Img src={staticFile(`ww3/photos/${s.f}.jpg`)} style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', objectPosition: `${s.fx * 100}% ${s.fy * 100}%`, transform: `translate(${s.dx * k * U + shake}px, 0) scale(${z})`, filter: `contrast(1.12) saturate(0.72) brightness(${0.78 * dim})` }} />
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 28%, rgba(0,0,0,0) 55%, rgba(20,0,0,0.65) 100%)' }} />
      <AbsoluteFill style={{ background: 'rgba(120,10,10,0.16)', mixBlendMode: 'multiply' }} />
      {s.f === 'bourse' && <Chart k={sm(k * 1.2)} />}
      <div style={{ position: 'absolute', top: 270 * U, left: 70 * U, right: 190 * U, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 * U }}>
        <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 50 * U, color: '#fff', letterSpacing: 5 * U, whiteSpace: 'nowrap', textShadow: `0 ${4 * U}px ${20 * U}px #000`, clipPath: `inset(0 ${(1 - sm(k * 4)) * 100}% 0 0)` }}>{s.title}</div>
        <div style={{ width: 120 * U * sm(k * 3), height: 6 * U, background: '#ff2d2d' }} />
        {s.sub && <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 27 * U, color: '#e6ecf5', letterSpacing: 1.5 * U, textAlign: 'center', background: 'rgba(0,0,0,0.55)', padding: `${8 * U}px ${16 * U}px`, borderRadius: 6 * U, opacity: sm((k - 0.15) * 4) }}>{s.sub}</div>}
      </div>
      <AbsoluteFill style={{ background: '#fff', opacity: flash * 0.55 }} />
    </AbsoluteFill>
  );
};

// ---------- composition ----------
export const TroisiemeGuerre: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / WW_FPS;
  const c = cam(t);
  // soleil : terminateur visible au début, globe en éclairage rasant ensuite, face nocturne à la fin
  const camDir = ll(c.lat, c.lon);
  const sunIntro = ll(5, c.lon - 70);
  const sunMap = ll(c.lat + 25, c.lon - 35);
  const sunEnd = ll(-10, c.lon + 150);
  const kMap = sm((t - 4.5) / 1.5), kEnd = sm((t - 33.9) / 0.6);
  const sun = sunIntro.clone().lerp(sunMap, kMap).lerp(sunEnd, kEnd).normalize();
  void camDir;
  const gain = lerp(lerp(1.35, 0.62, kMap), 0.9, kEnd), lights = lerp(lerp(1.6, 0.6, kMap), 1.5, kEnd), amb = lerp(lerp(0.07, 0.28, kMap), 0.09, kEnd);
  const draw = sm((t - 2.4) / 2.8);
  const bOp = 1 - 0.45 * sm((t - 34) / 1) ;

  const P = (a: number, b: number, fi = 0.4, fo = 0.4) => fade(t, a, b, fi, fo);
  const hls: HL[] = [
    { names: ['United States of America'], color: '#2f86ff', op: P(6.6, 13.0) * (1 - 0.6 * sm((t - 10) / 0.6)) },
    { names: NATO.filter((n) => n !== 'United States of America'), color: '#2f86ff', op: P(7.3, 13.0, 0.7) * (1 - 0.6 * sm((t - 10) / 0.6)) },
    { names: ['Russia'], color: '#ff3030', op: P(10.6, 13.4) + 0.35 * P(13.4, 20.6) },
    { names: ['China'], color: '#ff3030', op: P(11.3, 13.2) + P(21.4, 28.6, 0.5) },
    { names: ['Belarus'], color: '#ff3030', op: 0.25 * P(13.6, 20.6) },
    { names: ['Ukraine'], color: '#ffc21a', op: P(13.9, 20.7) },
    { names: ['Poland'], color: '#2f86ff', op: P(15.5, 20.7) },
    { names: ['Germany'], color: '#2f86ff', op: P(16.7, 20.7) },
    { names: ['France'], color: '#2f86ff', op: P(18.2, 20.7) },
    { names: ['United Kingdom'], color: '#2f86ff', op: P(18.8, 20.7) },
    { names: ['Taiwan'], color: '#ffc21a', op: P(22.5, 28.6) },
    { names: ['Japan'], color: '#2f86ff', op: P(23.5, 28.6) },
    { names: ['South Korea'], color: '#2f86ff', op: P(24.1, 28.6) },
    { names: ['North Korea'], color: '#ff3030', op: 0.35 * P(24.1, 26.4) },
    { names: ['India'], color: '#22c55e', op: P(26.3, 28.6) },
  ];
  const labs: Lab[] = [
    { name: 'ÉTATS-UNIS', flag: 'US', lon: -98, lat: 39, a: 6.6, b: 10.0, color: '#2f86ff', dy: -90, big: true },
    { name: 'OTAN', lon: 12, lat: 50, a: 7.3, b: 10.0, color: '#2f86ff', dy: -120, dx: 60, sub: '32 PAYS MEMBRES', big: true },
    { name: 'RUSSIE', flag: 'RU', lon: 95, lat: 62, a: 10.6, b: 13.0, color: '#ff3030', dy: -80, big: true },
    { name: 'CHINE', flag: 'CN', lon: 104, lat: 35, a: 11.3, b: 13.0, color: '#ff3030', dy: 160, big: true },
    { name: 'UKRAINE', flag: 'UA', lon: 31.5, lat: 49, a: 13.9, b: 20.7, color: '#ffc21a', dy: 120, dx: 20 },
    { name: 'POLOGNE', flag: 'PL', lon: 19.4, lat: 52.1, a: 15.5, b: 20.7, color: '#2f86ff', dy: -150, dx: 40 },
    { name: 'ALLEMAGNE', flag: 'DE', lon: 10.4, lat: 51.1, a: 16.7, b: 20.7, color: '#2f86ff', dy: 170, dx: -10 },
    { name: 'FRANCE', flag: 'FR', lon: 2.4, lat: 46.6, a: 18.2, b: 20.7, color: '#2f86ff', dy: 150, dx: -20, sub: 'PUISSANCE NUCLÉAIRE' },
    { name: 'ROYAUME-UNI', flag: 'GB', lon: -1.8, lat: 52.8, a: 18.8, b: 20.7, color: '#2f86ff', dy: -170, dx: 20, sub: 'PUISSANCE NUCLÉAIRE' },
    { name: 'CHINE', flag: 'CN', lon: 108, lat: 33, a: 21.4, b: 22.6, color: '#ff3030', dy: -80, big: true },
    { name: 'TAÏWAN', lon: 121, lat: 23.7, a: 22.5, b: 24.4, color: '#ffc21a', dy: 150, dx: 0, big: true },
    { name: 'JAPON', flag: 'JP', lon: 138.5, lat: 36.5, a: 23.5, b: 26.5, color: '#2f86ff', dy: -110, dx: 40 },
    { name: 'CORÉE DU SUD', flag: 'KR', lon: 127.8, lat: 36.4, a: 24.1, b: 26.5, color: '#2f86ff', dy: 170, dx: -30 },
    { name: 'INDE', flag: 'IN', lon: 79, lat: 22, a: 26.3, b: 28.6, color: '#22c55e', dy: 150, dx: -10, big: true },
    { name: 'CHINE', flag: 'CN', lon: 104, lat: 35, a: 26.6, b: 28.6, color: '#ff3030', dy: -90, dx: 20 },
  ];
  const globeOn = t < 28.6 || t >= 33.95;
  const mont = t >= 28.4 && t < 34.05;
  const endTxt = sm((t - 37.0) / 0.6);
  const fadeOut = sm((t - 39.2) / 0.8);
  const fadeIn = 1 - sm(t / 0.6);
  const vignette = 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 50%, rgba(0,0,0,0.75) 100%)';
  return (
    <AbsoluteFill style={{ background: '#010204', overflow: 'hidden' }}>
      {globeOn && (<>
        <AbsoluteFill style={{ backgroundImage: `url(${staticFile('ww3/etoiles.jpg')})`, backgroundSize: `${2600 + t * 8}px auto`, backgroundPosition: `${-300 - t * 6}px ${-200 - t * 3}px`, opacity: 0.55 * cl(1.6 - c.s / 1500), filter: 'brightness(0.8)' }} />
        <ThreeCanvas orthographic width={WW_W} height={WW_H} camera={{ position: [0, 0, 10], near: 0.1, far: 50, manual: true } as any} gl={{ antialias: true }} style={{ position: 'absolute', inset: 0 }}>
          <Globe c={c} sun={sun} gain={gain} lights={lights} amb={amb} />
        </ThreeCanvas>
        <MapSVG c={c} hls={hls} draw={draw} bOp={bOp} t={t} />
        {labs.map((l, i) => <Label key={i} l={l} c={c} t={t} />)}
      </>)}
      {mont && <Montage t={t} />}
      {/* encarts factuels */}
      <Fact t={t} a={8.3} b={10.1} title="ARTICLE 5 : UNE ATTAQUE CONTRE UN MEMBRE = UNE ATTAQUE CONTRE TOUS" src="TRAITÉ DE L'ATLANTIQUE NORD, 1949" color="#2f86ff" />
      <Fact t={t} a={11.9} b={13.0} title={'PARTENARIAT RUSSIE–CHINE « SANS LIMITES »'} src="DÉCLARATION COMMUNE, FÉVRIER 2022" />
      <Fact t={t} a={14.3} b={16.6} title="INVASION RUSSE À GRANDE ÉCHELLE DEPUIS LE 24 FÉVRIER 2022" color="#ffc21a" />
      <Fact t={t} a={22.9} b={24.6} title="TAÏWAN : PLUS DE 90 % DES PUCES LES PLUS AVANCÉES" src="SOURCE : BCG / SIA" color="#ffc21a" />
      <Fact t={t} a={24.9} b={26.3} title="JAPON ET CORÉE DU SUD : ALLIÉS DES ÉTATS-UNIS" src="TRAITÉS : CORÉE DU SUD 1953, JAPON 1960" color="#2f86ff" />
      <Fact t={t} a={26.6} b={28.5} title="INDE : PAYS LE PLUS PEUPLÉ DU MONDE" src="ONU, 2023" color="#22c55e" />
      {/* « Personne ne gagnerait » */}
      {t >= 34.0 && t < 35.6 && (
        <div style={{ position: 'absolute', top: 420 * U, left: 60 * U, right: 180 * U, textAlign: 'center', opacity: fade(t, 34.05, 35.6, 0.25, 0.3), fontFamily: FONT, fontWeight: 900, fontSize: 96 * U, color: '#fff', letterSpacing: 4 * U, lineHeight: 1.05, textShadow: `0 0 ${40 * U}px rgba(255,40,40,0.6), 0 ${6 * U}px ${20 * U}px #000`, transform: `scale(${1.08 - 0.08 * sm((t - 34.05) / 1.4)})` }}>PERSONNE<br />NE GAGNERAIT.</div>
      )}
      {/* fin */}
      {t >= 37.0 && (
        <div style={{ position: 'absolute', top: 360 * U, left: 60 * U, right: 180 * U, textAlign: 'center', opacity: endTxt, transform: `translateY(${(1 - endTxt) * 30 * U}px)` }}>
          <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 70 * U, color: '#fff', letterSpacing: 3 * U, lineHeight: 1.1, textShadow: `0 ${6 * U}px ${24 * U}px #000` }}>LA DIPLOMATIE<br />PEUT-ELLE ENCORE<br /><span style={{ color: '#ff2d2d' }}>L'EMPÊCHER ?</span></div>
          <div style={{ marginTop: 34 * U, display: 'inline-block', fontFamily: FONT, fontWeight: 800, fontSize: 34 * U, color: '#fff', letterSpacing: 3 * U, padding: `${12 * U}px ${26 * U}px`, border: `${3 * U}px solid #ff2d2d`, borderRadius: 40 * U, background: 'rgba(0,0,0,0.5)', opacity: sm((t - 37.6) / 0.5) }}>RÉPONDS EN COMMENTAIRE</div>
        </div>
      )}
      {/* habillage */}
      <AbsoluteFill style={{ background: vignette, pointerEvents: 'none' }} />
      <AbsoluteFill style={{ backgroundImage: `url(${staticFile('ww3/grain.png')})`, backgroundPosition: `${(frame * 137) % 512}px ${(frame * 241) % 512}px`, opacity: 0.07, mixBlendMode: 'overlay' }} />
      <div style={{ position: 'absolute', top: 175 * U, left: 60 * U, display: 'flex', alignItems: 'center', gap: 12 * U, opacity: cl((t - 3.0) / 0.4) * (1 - endTxt * 0) , fontFamily: FONT, fontWeight: 800, fontSize: 24 * U, letterSpacing: 4 * U, color: '#fff' }}>
        <div style={{ width: 14 * U, height: 14 * U, borderRadius: '50%', background: '#ff2d2d', opacity: 0.5 + 0.5 * Math.sin(t * 6) }} />SCÉNARIO FICTIF
      </div>
      {globeOn && t < 34 && <div style={{ position: 'absolute', top: 175 * U, right: 60 * U, fontFamily: 'monospace', fontSize: 22 * U, color: '#cfe3ff', opacity: 0.75 * cl((t - 3.0) / 0.4), letterSpacing: 2 * U }}>
        {Math.abs(c.lat).toFixed(2)}°{c.lat >= 0 ? 'N' : 'S'} {Math.abs(c.lon).toFixed(2)}°{c.lon >= 0 ? 'E' : 'O'}
      </div>}
      {!(t >= 34.0 && t < 35.5) && t < 37.1 && <Captions t={t} />}
      <AbsoluteFill style={{ background: '#000', opacity: Math.max(fadeOut, fadeIn) }} />
    </AbsoluteFill>
  );
};
