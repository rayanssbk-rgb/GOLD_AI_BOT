// Drapeaux nationaux dessinés en SVG d'après leurs spécifications officielles (proportions, couleurs, positions).
import React from 'react';

type F = { r: number; draw: (id: string) => React.ReactNode }; // r = largeur / hauteur ; dessin dans un repère 0..100*r x 0..100
const star = (cx: number, cy: number, R: number, rotDeg = 0) => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? R * 0.381966 : R, a = ((-90 + rotDeg + i * 36) * Math.PI) / 180;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(3)},${(cy + rr * Math.sin(a)).toFixed(3)}`);
  }
  return pts.join(' ');
};

const FLAGS: Record<string, F> = {
  // France : bleu, blanc, rouge (2:3)
  FR: { r: 1.5, draw: () => (<><rect width={50} height={100} fill="#000091" /><rect x={50} width={50} height={100} fill="#fff" /><rect x={100} width={50} height={100} fill="#E1000F" /></>) },
  // Allemagne : noir, rouge, or (3:5)
  DE: { r: 5 / 3, draw: () => (<><rect width={166.67} height={33.34} fill="#000" /><rect y={33.33} width={166.67} height={33.34} fill="#DD0000" /><rect y={66.66} width={166.67} height={33.34} fill="#FFCC00" /></>) },
  // Pologne : blanc, rouge (5:8)
  PL: { r: 1.6, draw: () => (<><rect width={160} height={50} fill="#fff" /><rect y={50} width={160} height={50} fill="#DC143C" /></>) },
  // Ukraine : bleu, jaune (2:3)
  UA: { r: 1.5, draw: () => (<><rect width={150} height={50} fill="#0057B7" /><rect y={50} width={150} height={50} fill="#FFD700" /></>) },
  // Russie : blanc, bleu, rouge (2:3)
  RU: { r: 1.5, draw: () => (<><rect width={150} height={33.34} fill="#fff" /><rect y={33.33} width={150} height={33.34} fill="#0039A6" /><rect y={66.66} width={150} height={33.34} fill="#D52B1E" /></>) },
  // Japon : disque rouge de diamètre 3/5 de la hauteur (2:3)
  JP: { r: 1.5, draw: () => (<><rect width={150} height={100} fill="#fff" /><circle cx={75} cy={50} r={30} fill="#BC002D" /></>) },
  // Chine : grille 30 x 20 ; grande étoile en (5,5) rayon 3 ; petites étoiles rayon 1 pointées vers la grande (2:3)
  CN: {
    r: 1.5, draw: () => {
      const k = 100 / 20; const small: [number, number][] = [[10, 2], [12, 4], [12, 7], [10, 9]];
      return (<><rect width={150} height={100} fill="#EE1C25" />
        <polygon points={star(5 * k, 5 * k, 3 * k)} fill="#FFFF00" />
        {small.map(([x, y], i) => { const ang = (Math.atan2(5 - y, 5 - x) * 180) / Math.PI; return <polygon key={i} points={star(x * k, y * k, 1 * k, ang + 90)} fill="#FFFF00" />; })}</>);
    },
  },
  // États-Unis : 13 bandes, canton 7 bandes x 0,76 H, 50 étoiles (10:19)
  US: {
    r: 1.9, draw: () => {
      const H = 100, sh = H / 13, cw = 0.76 * H, ch = 7 * sh, E = 0.054 * H, G = 0.063 * H, R = 0.0616 * H / 2;
      const stars: React.ReactNode[] = [];
      for (let i = 1; i <= 9; i++) for (let j = 1; j <= 11; j++) if ((i + j) % 2 === 0) stars.push(<polygon key={`${i}-${j}`} points={star(j * G, i * E, R)} fill="#fff" />);
      return (<><rect width={190} height={100} fill="#fff" />
        {Array.from({ length: 7 }, (_, i) => <rect key={i} y={i * 2 * sh} width={190} height={sh} fill="#B22234" />)}
        <rect width={cw} height={ch} fill="#3C3B6E" />{stars}</>);
    },
  },
  // Royaume-Uni : Union Jack (1:2), croix de Saint-Patrick décalée (contre-changée)
  GB: {
    r: 2, draw: (id) => (<g transform="scale(3.3333)">
      <clipPath id={`${id}s`}><path d="M0,0 v30 h60 v-30 z" /></clipPath>
      <clipPath id={`${id}t`}><path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" /></clipPath>
      <g clipPath={`url(#${id}s)`}>
        <path d="M0,0 v30 h60 v-30 z" fill="#012169" />
        <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth={6} />
        <path d="M0,0 L60,30 M60,0 L0,30" clipPath={`url(#${id}t)`} stroke="#C8102E" strokeWidth={4} />
        <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth={10} />
        <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth={6} />
      </g></g>),
  },
  // Corée du Sud : taegeuk et quatre trigrammes (2:3)
  KR: {
    r: 1.5, draw: (id) => (<g transform="translate(75,50) scale(2.08333)">
      <path d="M-36-24h72v48h-72z" fill="#fff" />
      <g transform="rotate(-56.3099325)">
        <g id={`${id}b2`}><path id={`${id}b`} d="M-6-25H6M-6-22H6M-6-19H6" stroke="#000" strokeWidth={2} /><use href={`#${id}b`} y={44} /></g>
        <path stroke="#fff" strokeWidth={1} d="M0,17v10" />
        <circle fill="#CD2E3A" r={12} />
        <path fill="#0047A0" d="M0-12A6,6 0 0 0 0,0A6,6 0 0 1 0,12A12,12 0 0,1 0-12Z" />
      </g>
      <g transform="rotate(-123.6900675)">
        <use href={`#${id}b2`} />
        <path stroke="#fff" strokeWidth={1} d="M0-23.5v3M0,17v3.5M0,23.5v3" />
      </g></g>),
  },
  // Inde : safran, blanc, vert ; roue d'Ashoka à 24 rayons (2:3)
  IN: {
    r: 1.5, draw: () => {
      const cx = 75, cy = 50, R = 12.5;
      return (<><rect width={150} height={33.34} fill="#FF671F" /><rect y={33.33} width={150} height={33.34} fill="#fff" /><rect y={66.66} width={150} height={33.34} fill="#046A38" />
        <circle cx={cx} cy={cy} r={R} fill="none" stroke="#06038D" strokeWidth={1.6} />
        <circle cx={cx} cy={cy} r={2.2} fill="#06038D" />
        {Array.from({ length: 24 }, (_, i) => { const a = (i * 15 * Math.PI) / 180, b = a + (7.5 * Math.PI) / 180; return (<g key={i}>
          <line x1={cx} y1={cy} x2={cx + R * Math.cos(a)} y2={cy + R * Math.sin(a)} stroke="#06038D" strokeWidth={0.7} />
          <circle cx={cx + (R - 0.9) * Math.cos(b)} cy={cy + (R - 0.9) * Math.sin(b)} r={0.55} fill="#06038D" /></g>); })}</>);
    },
  },
};

// Drapeau avec ondulation (reflets qui se déplacent) ; h = hauteur en px
export const Drapeau: React.FC<{ code: string; h: number; t: number; id: string }> = ({ code, h, t, id }) => {
  const f = FLAGS[code]; if (!f) return null;
  const w = h * f.r;
  const ph = t * 2.2;
  return (
    <div style={{ position: 'relative', width: w, height: h, borderRadius: h * 0.06, overflow: 'hidden', boxShadow: `0 ${h * 0.08}px ${h * 0.3}px rgba(0,0,0,0.6)`, transform: `perspective(${h * 8}px) rotateY(${Math.sin(ph) * 6}deg) skewY(${Math.sin(ph * 0.7) * 1.2}deg)` }}>
      <svg width={w} height={h} viewBox={`0 0 ${100 * f.r} 100`} preserveAspectRatio="none" style={{ display: 'block' }}>{f.draw(id)}</svg>
      <div style={{ position: 'absolute', inset: 0, background: `repeating-linear-gradient(100deg, rgba(0,0,0,0.16) ${0}px, rgba(255,255,255,0.10) ${w * 0.18}px, rgba(0,0,0,0.16) ${w * 0.36}px)`, backgroundPositionX: `${(ph * w * 0.12) % (w * 0.36)}px`, mixBlendMode: 'overlay' }} />
      <div style={{ position: 'absolute', inset: 0, border: `${Math.max(1, h * 0.03)}px solid rgba(255,255,255,0.35)`, borderRadius: h * 0.06 }} />
    </div>
  );
};
export const FLAG_CODES = Object.keys(FLAGS);
