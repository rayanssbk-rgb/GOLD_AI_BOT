// « Pourquoi tu dois entreprendre jeune » — mini-documentaire TikTok 9:16, 45 s, 30 i/s (1440x2560 rendu x1,5 = 2160x3840).
// Même habillage que le documentaire « troisième guerre mondiale » : titres de chapitre, sous-titres bas, grain, vignettage.
// Photos réelles (Wikimedia Commons) animées en caméra : travelling, zoom, bougé à l'épaule, mise au point, poussières de lumière.
// Étalonnage : sombre et contrasté au début, de plus en plus lumineux et chaud. Aucun voile gris (pas de calque gris ni de délavage).
import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import CAPS from './jeune_captions.json';

export const JE_FPS = 30, JE_DUR = 45, JE_W = 1440, JE_H = 2560;
const U = JE_W / 1080;
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = (x: number) => { const k = cl(x); return k * k * (3 - 2 * k); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const fade = (t: number, a: number, b: number, fi = 0.35, fo = 0.35) => cl((t - a) / fi) * cl((b - t) / fo);
const FONT = 'Inter, sans-serif';
const GOLD = '#ffb21e';
// bruit doux (bougé de caméra)
const nz = (t: number, s: number) => Math.sin(t * 1.3 + s) * 0.6 + Math.sin(t * 2.7 + s * 2.1) * 0.3 + Math.sin(t * 5.1 + s * 3.7) * 0.1;

// [fichier, début, fin, zoom départ, zoom fin, panX (px fin), panY, focusX %, focusY %, mise au point, flou de bougé]
type Shot = { f: string; a: number; b: number; z0: number; z1: number; px: number; py: number; fx?: number; fy?: number; focus?: boolean; shake?: number; xf?: number; rain?: boolean };
const SHOTS: Shot[] = [
  // 1. le temps passe
  { f: 'ville_nuit', a: 0, b: 1.6, z0: 1.32, z1: 1.12, px: 0, py: 40, fx: 50, shake: 0.4 },
  { f: 'metro', a: 1.6, b: 2.75, z0: 1.08, z1: 1.18, px: -20, py: 0, fx: 50, focus: true, shake: 1 },
  { f: 'telephone', a: 2.75, b: 3.65, z0: 1.2, z1: 1.1, px: 0, py: -30, fx: 55, shake: 1 },
  { f: 'seul_ordi', a: 3.65, b: 4.6, z0: 1.05, z1: 1.16, px: 10, py: 0, fx: 50, focus: true, shake: 0.6 },
  // 2. la réalité
  { f: 'reveil', a: 4.6, b: 5.65, z0: 1.25, z1: 1.1, px: 0, py: 0, fx: 45, shake: 0.3 },
  { f: 'gare_foule', a: 5.65, b: 6.95, z0: 1.1, z1: 1.2, px: 30, py: 0, fx: 50, shake: 0.5 },
  { f: 'heure_pointe', a: 6.95, b: 8.3, z0: 1.18, z1: 1.08, px: -30, py: 0, fx: 45, shake: 0.7 },
  { f: 'train_flou', a: 8.3, b: 9.65, z0: 1.06, z1: 1.14, px: 40, py: 0, fx: 60, shake: 0.5 },
  // 3. construire son avenir
  { f: 'apprendre', a: 9.65, b: 12.0, z0: 1.05, z1: 1.18, px: 0, py: 20, fx: 45, focus: true, shake: 0.5 },
  { f: 'bureau', a: 12.0, b: 14.75, z0: 1.2, z1: 1.06, px: 0, py: -40, fx: 50, shake: 0.4 },
  { f: 'colis', a: 14.75, b: 16.15, z0: 1.1, z1: 1.22, px: 0, py: 0, fx: 50, shake: 0.6 },
  { f: 'papier', a: 16.15, b: 17.25, z0: 1.25, z1: 1.12, px: 0, py: 0, fx: 50, shake: 0.4 },
  { f: 'clavier', a: 17.25, b: 18.65, z0: 1.08, z1: 1.2, px: 0, py: 30, fx: 50, focus: true, shake: 0.5 },
  { f: 'montee', a: 18.65, b: 20.05, z0: 1.18, z1: 1.06, px: 0, py: -50, fx: 50, shake: 0.8 },
  // 4. les sacrifices
  { f: 'soiree', a: 20.05, b: 22.45, z0: 1.06, z1: 1.16, px: -20, py: 0, fx: 50, shake: 0.6 },
  { f: 'bokeh', a: 22.45, b: 23.95, z0: 1.2, z1: 1.08, px: 0, py: 0, fx: 50, shake: 0.3 },
  { f: 'pluie_nuit', a: 23.95, b: 25.95, z0: 1.05, z1: 1.15, px: 0, py: 0, fx: 50, shake: 0.3, rain: true },
  { f: 'fete_plage', a: 25.95, b: 28.05, z0: 1.15, z1: 1.05, px: 30, py: 0, fx: 50, shake: 0.5 },
  { f: 'quai', a: 28.05, b: 30.1, z0: 1.06, z1: 1.16, px: -30, py: 0, fx: 50, shake: 0.6, xf: 0.6 },
  // 5. dix ans plus tard
  { f: 'avion', a: 30.1, b: 31.65, z0: 1.15, z1: 1.05, px: 0, py: 0, fx: 60, shake: 0.6, xf: 0.6 },
  { f: 'attente', a: 31.65, b: 34.0, z0: 1.05, z1: 1.14, px: 20, py: 0, fx: 45, shake: 0.4 },
  { f: 'terrasse', a: 34.0, b: 35.75, z0: 1.12, z1: 1.04, px: 0, py: -20, fx: 50, shake: 0.4, xf: 0.4 },
  { f: 'sommet', a: 35.75, b: 37.35, z0: 1.05, z1: 1.14, px: 0, py: 0, fx: 50, shake: 0.6 },
  // 6. conclusion
  { f: 'lever_soleil', a: 37.35, b: 40.6, z0: 1.3, z1: 1.06, px: 0, py: 60, fx: 50, shake: 0.2, xf: 0.5 },
];

const CHAP: [number, number, string][] = [
  [4.6, 6.6, 'LA RÉALITÉ'], [9.65, 11.6, 'CONSTRUIRE SON AVENIR'], [20.05, 22.0, 'LES SACRIFICES'],
];

// étalonnage global : sombre → lumineux
const grade = (t: number) => {
  const k = sm((t - 15) / 23);
  return { bri: lerp(0.86, 1.06, k), sat: lerp(0.9, 1.12, k), con: lerp(1.22, 1.1, k), warm: lerp(0, 0.22, k), cool: lerp(0.18, 0, sm((t - 8) / 20)) };
};

const Plan: React.FC<{ s: Shot; t: number; op: number }> = ({ s, t, op }) => {
  const k = (t - s.a) / (s.b - s.a);
  const e = sm(k) * 0.6 + k * 0.4;
  const z = lerp(s.z0, s.z1, e);
  const sh = (s.shake ?? 0.5) * 7 * U;
  const x = lerp(0, s.px, e) * U + nz(t, s.a * 3) * sh, y = lerp(0, s.py, e) * U + nz(t, s.a * 5 + 9) * sh;
  const rot = nz(t, s.a * 7) * 0.25 * (s.shake ?? 0.5);
  const blur = s.focus ? lerp(9, 0, sm((t - s.a) / 0.5)) : 0;
  const g = grade(t);
  return (
    <AbsoluteFill style={{ opacity: op, overflow: 'hidden' }}>
      <Img src={staticFile(`jeune/photos/${s.f}.jpg`)} style={{
        position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', objectPosition: `${s.fx ?? 50}% ${s.fy ?? 50}%`,
        transform: `translate(${x}px, ${y}px) scale(${z}) rotate(${rot}deg)`,
        filter: `contrast(${g.con}) saturate(${g.sat}) brightness(${g.bri}) blur(${blur}px)`,
      }} />
    </AbsoluteFill>
  );
};

// pluie sur la vitre (traînées)
const Pluie: React.FC<{ t: number; op: number }> = ({ t, op }) => (
  <svg width={JE_W} height={JE_H} style={{ position: 'absolute', inset: 0, opacity: op }}>
    {Array.from({ length: 90 }, (_, i) => {
      const h = (Math.sin(i * 12.9898) * 43758.5453) % 1, h2 = (Math.sin(i * 78.233) * 12345.678) % 1;
      const x = Math.abs(h) * JE_W, sp = 900 + Math.abs(h2) * 1400, y = ((t * sp + Math.abs(h2) * 4000) % (JE_H + 400)) - 200;
      return <line key={i} x1={x} y1={y} x2={x - 6} y2={y + 70 + Math.abs(h) * 90} stroke="#dfe9ff" strokeOpacity={0.18 + Math.abs(h2) * 0.2} strokeWidth={2 + Math.abs(h) * 2} strokeLinecap="round" />;
    })}
  </svg>
);

// fuite de lumière chaude (fin)
const Lumiere: React.FC<{ t: number; op: number }> = ({ t, op }) => (
  <AbsoluteFill style={{ opacity: op, mixBlendMode: 'screen', background: `radial-gradient(ellipse 70% 45% at ${30 + 25 * Math.sin(t * 0.4)}% ${18 + 6 * Math.sin(t * 0.3)}%, rgba(255,170,70,0.55) 0%, rgba(255,120,40,0.18) 45%, rgba(0,0,0,0) 75%)` }} />
);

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
              color: w.hot ? GOLD : '#ffffff', opacity: on ? 1 : 0.5, transform: `scale(${cur ? 1.07 : 1})`,
              WebkitTextStroke: `${8 * U}px #000`, paintOrder: 'stroke fill', textShadow: `0 ${6 * U}px ${18 * U}px rgba(0,0,0,0.8)`,
            }}>{w.t}</span>
          );
        })}
      </div>
    </div>
  );
};

const Chapitre: React.FC<{ t: number; a: number; b: number; txt: string }> = ({ t, a, b, txt }) => {
  const op = fade(t, a, b, 0.25, 0.4); if (op <= 0) return null;
  const k = sm((t - a) / 0.5);
  return (
    <div style={{ position: 'absolute', top: 270 * U, left: 70 * U, right: 190 * U, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 * U, opacity: op }}>
      <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 50 * U, color: '#fff', letterSpacing: 7 * U, whiteSpace: 'nowrap', textShadow: `0 ${4 * U}px ${20 * U}px #000`, clipPath: `inset(0 ${(1 - k) * 100}% 0 0)` }}>{txt}</div>
      <div style={{ width: 130 * U * k, height: 6 * U, background: GOLD }} />
    </div>
  );
};

export const JeuneEntreprendre: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / JE_FPS;
  const g = grade(t);
  // plan courant + fondu enchaîné éventuel avec le précédent
  const i = SHOTS.findIndex((s) => t >= s.a && t < s.b);
  const cur = SHOTS[i];
  const prev = i > 0 ? SHOTS[i - 1] : null;
  const xf = cur?.xf ?? 0;
  const kx = xf > 0 ? cl((t - cur.a) / xf) : 1;
  const punch = cur && !xf ? Math.max(0, 1 - (t - cur.a) / 0.1) : 0;
  // âge qui défile (scène 2)
  const age = Math.min(29, 20 + Math.floor(Math.max(0, t - 4.9) / 0.5));
  const ageOp = fade(t, 4.9, 9.6, 0.3, 0.4);
  const dix = fade(t, 30.2, 32.1, 0.3, 0.5);
  const fin = sm((t - 40.1) / 0.45);
  const q1 = sm((t - 40.8) / 0.7), q2 = sm((t - 42.4) / 0.7);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {prev && kx < 1 && <Plan s={{ ...prev, b: cur.a + xf }} t={t} op={1} />}
      {cur && <div style={{ position: 'absolute', inset: 0, transform: `scale(${1 + punch * 0.04})` }}><Plan s={cur} t={t} op={kx} /></div>}
      {cur?.rain && <Pluie t={t} op={fade(t, cur.a, cur.b, 0.2, 0.2)} />}
      {/* tons : froid au début, chaud ensuite (soft-light, sans voile) */}
      <AbsoluteFill style={{ mixBlendMode: 'soft-light', background: `rgba(40,90,160,${g.cool})` }} />
      <AbsoluteFill style={{ mixBlendMode: 'soft-light', background: `rgba(255,150,60,${g.warm})` }} />
      <Lumiere t={t} op={Math.max(fade(t, 30.1, 31.8, 0.4, 0.8) * 0.8, fade(t, 33.9, 40.4, 0.8, 0.6))} />
      {/* vignettage noir (multiplication, pas de gris) */}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 85% 70% at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.6) 100%)' }} />
      {/* bas d'image légèrement assombri pour la lisibilité des sous-titres */}
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0) 50%, rgba(0,0,0,0.28) 70%, rgba(0,0,0,0) 90%)' }} />
      <AbsoluteFill style={{ backgroundImage: `url(${staticFile('jeune/grain.png')})`, backgroundPosition: `${(frame * 137) % 512}px ${(frame * 241) % 512}px`, opacity: 0.06, mixBlendMode: 'overlay' }} />
      {CHAP.map(([a, b, txt]) => <Chapitre key={txt} t={t} a={a} b={b} txt={txt} />)}
      {ageOp > 0 && (
        <div style={{ position: 'absolute', top: 400 * U, left: 70 * U, right: 190 * U, textAlign: 'center', opacity: ageOp, fontFamily: FONT, fontWeight: 900, fontSize: 150 * U, color: '#fff', letterSpacing: 2 * U, textShadow: `0 ${6 * U}px ${30 * U}px rgba(0,0,0,0.85)` }}>
          {age}<span style={{ fontSize: 60 * U, color: GOLD, marginLeft: 16 * U }}>ANS</span>
        </div>
      )}
      {dix > 0 && (
        <div style={{ position: 'absolute', top: 300 * U, left: 60 * U, right: 180 * U, textAlign: 'center', opacity: dix, transform: `scale(${1.06 - 0.06 * sm((t - 30.2) / 1.5)})` }}>
          <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 110 * U, color: '#fff', letterSpacing: 4 * U, lineHeight: 1, textShadow: `0 ${6 * U}px ${30 * U}px rgba(0,0,0,0.7)` }}>10 ANS</div>
          <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 44 * U, color: GOLD, letterSpacing: 12 * U, marginTop: 12 * U, textShadow: `0 ${4 * U}px ${20 * U}px rgba(0,0,0,0.7)` }}>PLUS TARD</div>
        </div>
      )}
      {t < 40.3 && <Captions t={t} />}
      {/* écran noir final */}
      <AbsoluteFill style={{ background: '#000', opacity: fin }} />
      {t >= 40.5 && (
        <div style={{ position: 'absolute', top: 760 * U, left: 90 * U, right: 170 * U, textAlign: 'center', fontFamily: FONT }}>
          <div style={{ fontWeight: 700, fontSize: 60 * U, color: '#fff', lineHeight: 1.2, opacity: q1, transform: `translateY(${(1 - q1) * 20 * U}px)`, filter: `blur(${(1 - q1) * 6}px)` }}>Le meilleur moment pour commencer, c’était hier.</div>
          <div style={{ width: 120 * U * q2, height: 5 * U, background: GOLD, margin: `${50 * U}px auto` }} />
          <div style={{ fontWeight: 900, fontSize: 66 * U, color: '#fff', lineHeight: 1.2, opacity: q2, transform: `translateY(${(1 - q2) * 20 * U}px)`, filter: `blur(${(1 - q2) * 6}px)` }}>Le deuxième meilleur moment, c’est <span style={{ color: GOLD }}>aujourd’hui.</span></div>
        </div>
      )}
      <AbsoluteFill style={{ background: '#000', opacity: 1 - sm(t / 0.5) }} />
    </AbsoluteFill>
  );
};
