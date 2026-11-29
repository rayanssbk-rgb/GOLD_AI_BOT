// Vidéo test : personnage « sticker » animé qui marche dans le parc en bas de la photo, caméra qui le suit
// (vue à la troisième personne). Tout est dessiné et animé ici (SVG), aucun outil IA.
import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';

export const SW_FPS = 30;
export const SW_DUR = 5;
const W = 1080, H = 1920;
const IW = 2016, IH = 1512;
const S = H / IH;                       // échelle photo -> vidéo
const FEET_Y = 1478;                    // sol du parc (coordonnées photo)
const LAMPS = [368, 1160];              // lampadaires (x photo)

const sin = Math.sin, cos = Math.cos;
const deg = (r: number) => (r * 180) / Math.PI;

// un segment (os) qui pivote autour de son haut
const Seg: React.FC<{ x: number; y: number; a: number; children: React.ReactNode }> = ({ x, y, a, children }) => (
  <g transform={`translate(${x} ${y}) rotate(${a})`}>{children}</g>
);

const Leg: React.FC<{ hip: number; knee: number; color: string; shoe: string; back?: boolean }> = ({ hip, knee, color, shoe, back }) => (
  <Seg x={0} y={0} a={hip}>
    <rect x={-17} y={-6} width={34} height={66} rx={16} fill={color} />
    <Seg x={0} y={58} a={knee}>
      <rect x={-15} y={-6} width={30} height={60} rx={14} fill={color} />
      <path d="M -18 50 Q -20 70 0 72 L 40 72 Q 52 70 48 58 Q 40 48 18 46 L -14 46 Z" fill={shoe} />
      <rect x={-18} y={66} width={68} height={8} rx={4} fill={back ? '#cfcfd6' : '#ffffff'} />
    </Seg>
  </Seg>
);

const Arm: React.FC<{ sh: number; el: number; color: string; skin: string }> = ({ sh, el, color, skin }) => (
  <Seg x={0} y={0} a={sh}>
    <rect x={-15} y={-8} width={30} height={58} rx={14} fill={color} />
    <Seg x={0} y={46} a={el}>
      <rect x={-13} y={-6} width={26} height={50} rx={12} fill={color} />
      <circle cx={0} cy={50} r={14} fill={skin} />
    </Seg>
  </Seg>
);

const Character: React.FC<{ t: number; light: number }> = ({ t, light }) => {
  const p = t * Math.PI * 2 * 1.9;           // cadence de marche
  const bob = Math.abs(sin(p)) * 9;
  const hipF = deg(0.5 * sin(p)), hipB = deg(-0.5 * sin(p));
  const kneeF = deg(Math.max(0, 0.9 * sin(p - 1.4))), kneeB = deg(Math.max(0, -0.9 * sin(p - 1.4)));
  const shF = deg(-0.55 * sin(p)), shB = deg(0.55 * sin(p));
  const elF = deg(-0.35 - 0.25 * Math.max(0, sin(p))), elB = deg(-0.35 - 0.25 * Math.max(0, -sin(p)));
  const skin = '#c98b5f', hood = '#ffcc1f', hoodDark = '#e0a800', pants = '#22242b', pantsDark = '#15161b';
  return (
    <g style={{ filter: `brightness(${0.82 + 0.35 * light}) sepia(${0.28 * light}) saturate(${1 + 0.2 * light})` }}>
    <g transform={`translate(0 ${-bob})`} filter="url(#sticker)">
      {/* jambe et bras arrière (plus sombres) */}
      <g transform="translate(-6 -150)"><Leg hip={hipB} knee={kneeB} color={pantsDark} shoe="#d9d9e0" back /></g>
      <g transform="translate(-14 -258)"><Arm sh={shB} el={elB} color={hoodDark} skin="#b07650" /></g>
      {/* buste (sweat à capuche) */}
      <path d="M -46 -270 Q -50 -200 -40 -140 L 44 -140 Q 54 -205 44 -270 Q 0 -292 -46 -270 Z" fill={hood} />
      <rect x={-44} y={-160} width={90} height={22} rx={10} fill={hoodDark} />
      <path d="M -10 -232 L 30 -232 L 30 -196 L -10 -196 Z" fill={hoodDark} opacity={0.8} />
      {/* tête */}
      <g transform={`translate(4 ${-300 + sin(p * 2) * 1.5})`}>
        <path d="M -38 -6 Q -46 -62 0 -70 Q 44 -66 44 -14 Q 46 22 18 30 L -22 30 Q -40 22 -38 -6 Z" fill={hood} />
        <ellipse cx={14} cy={-2} rx={30} ry={33} fill={skin} />
        {/* cheveux bouclés */}
        {[-12, 0, 12, 24, 34].map((x, i) => <circle key={i} cx={x} cy={-30 + (i % 2) * 4} r={11} fill="#1d1410" />)}
        <circle cx={30} cy={-4} r={4.2} fill="#1d1410" />
        <path d="M 20 18 Q 30 22 38 14" stroke="#7a3f25" strokeWidth={4} fill="none" strokeLinecap="round" />
        <path d="M 22 -14 L 38 -16" stroke="#1d1410" strokeWidth={4} strokeLinecap="round" />
        {/* casque autour du cou */}
        <path d="M -20 32 Q 8 50 36 32" stroke="#ff4d6d" strokeWidth={7} fill="none" strokeLinecap="round" />
      </g>
      {/* jambe et bras avant */}
      <g transform="translate(6 -150)"><Leg hip={hipF} knee={kneeF} color={pants} shoe="#ffffff" /></g>
      <g transform="translate(10 -258)"><Arm sh={shF} el={elF} color={hood} skin={skin} /></g>
    </g>
    </g>
  );
};

export const StickerWalk: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / SW_FPS;
  // le perso traverse le parc de gauche à droite ; la caméra le suit avec un léger retard
  const cx = interpolate(t, [0, SW_DUR], [520, 1320]);
  const camX = interpolate(t, [0, SW_DUR], [480, 1240]) ;
  const viewW = W / S;
  const left = Math.min(Math.max(camX - viewW / 2, 0), IW - viewW);
  const zoom = interpolate(t, [0, SW_DUR], [1.0, 1.04]);
  const light = Math.max(...LAMPS.map((lx) => Math.exp(-(((cx - lx) / 260) ** 2))));
  const sx = (cx - left) * S, sy = FEET_Y * S;
  const scale = 0.72;
  const fade = interpolate(frame, [0, 8, SW_DUR * SW_FPS - 10, SW_DUR * SW_FPS], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ backgroundColor: '#000', opacity: fade }}>
      <AbsoluteFill style={{ transform: `scale(${zoom})`, transformOrigin: `${sx}px ${sy}px` }}>
        <Img src={staticFile('decor-aube.jpg')} style={{ position: 'absolute', left: -left * S, top: 0, width: IW * S, height: IH * S }} />
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
          <defs>
            <filter id="sticker" x="-50%" y="-50%" width="200%" height="200%">
              <feMorphology in="SourceAlpha" operator="dilate" radius={7} result="d" />
              <feFlood floodColor="#ffffff" />
              <feComposite in2="d" operator="in" result="outline" />
              <feGaussianBlur in="d" stdDeviation={6} result="sb" />
              <feOffset in="sb" dx={6} dy={8} result="so" />
              <feFlood floodColor="#000" floodOpacity={0.45} />
              <feComposite in2="so" operator="in" result="shadow" />
              <feMerge><feMergeNode in="shadow" /><feMergeNode in="outline" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
            <radialGradient id="ground"><stop offset="0" stopColor="#000" stopOpacity={0.55} /><stop offset="1" stopColor="#000" stopOpacity={0} /></radialGradient>
          </defs>
          <ellipse cx={sx} cy={sy + 4} rx={78} ry={14} fill="url(#ground)" />
          <g transform={`translate(${sx} ${sy}) scale(${scale})`}>
            <Character t={t} light={light} />
          </g>
        </svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
