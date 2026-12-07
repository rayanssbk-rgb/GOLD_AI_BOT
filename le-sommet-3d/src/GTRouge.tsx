// « GT rouge » : grand tourisme à moteur avant (long capot, habitacle reculé, fastback à becquet, 4 feux ronds,
// 4 sorties d'échappement, prise d'air sur l'aile), inspirée des photos fournies. Aucun logo ni nom de marque.
import React, { useMemo } from 'react';
import * as THREE from 'three';

function bodyShape() {
  const s = new THREE.Shape();
  s.moveTo(2.22, 0.22);
  s.quadraticCurveTo(2.42, 0.24, 2.42, 0.40);          // museau bas et large
  s.quadraticCurveTo(2.40, 0.56, 2.18, 0.62);          // nez
  s.quadraticCurveTo(1.30, 0.80, 0.30, 0.86);          // très long capot
  s.lineTo(-1.50, 0.90);                                // ceinture
  s.quadraticCurveTo(-2.05, 0.93, -2.28, 0.97);        // becquet « queue de canard »
  s.lineTo(-2.34, 0.90);
  s.quadraticCurveTo(-2.40, 0.62, -2.30, 0.30);        // face arrière
  s.lineTo(-1.90, 0.24);
  s.absarc(-1.40, 0.36, 0.47, 0, Math.PI, false);
  s.lineTo(1.00, 0.23);
  s.absarc(1.48, 0.36, 0.47, Math.PI, 0, true);
  s.lineTo(2.22, 0.22);
  return s;
}
function cabinShape() {
  const s = new THREE.Shape();
  s.moveTo(0.30, 0.82);
  s.quadraticCurveTo(-0.05, 1.08, -0.38, 1.24);        // pare-brise très incliné, reculé
  s.quadraticCurveTo(-0.70, 1.29, -1.00, 1.25);        // toit court
  s.quadraticCurveTo(-1.55, 1.10, -2.02, 0.92);        // fastback
  s.lineTo(0.30, 0.82);
  return s;
}
function sculpt(g: THREE.BufferGeometry, waist = 0.15) {
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const top = Math.min(1, Math.max(0, (y - 0.5) / 0.8));
    const ends = Math.pow(Math.min(1, Math.abs(x) / 2.45), 3);
    // ailes arrière larges (hanches) : on élargit un peu derrière l'habitacle
    const hips = Math.exp(-(((x + 1.35) / 0.6) ** 2)) * (y < 0.95 ? 1 : 0);
    p.setZ(i, z * (1 - waist * top) * (1 - 0.22 * ends) * (1 + 0.05 * hips));
    p.setY(i, y - 0.05 * ends * (y > 0.5 ? 1 : 0));
  }
  g.computeVertexNormals();
  return g;
}

export function gtMats(): Record<string, THREE.Material> {
  return {
    paint: new THREE.MeshPhysicalMaterial({ color: '#c8101a', metalness: 0.25, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.8 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#07090d', metalness: 0.2, roughness: 0.05, clearcoat: 1, envMapIntensity: 2.2 }),
    black: new THREE.MeshStandardMaterial({ color: '#0a0a0c', roughness: 0.45, metalness: 0.3 }),
    tyre: new THREE.MeshStandardMaterial({ color: '#111214', roughness: 0.85 }),
    silver: new THREE.MeshStandardMaterial({ color: '#d3d6db', roughness: 0.18, metalness: 1, envMapIntensity: 2 }),
    chrome: new THREE.MeshStandardMaterial({ color: '#c9d2dc', roughness: 0.1, metalness: 1, envMapIntensity: 2 }),
    disc: new THREE.MeshStandardMaterial({ color: '#5d6068', roughness: 0.35, metalness: 0.9 }),
    caliper: new THREE.MeshStandardMaterial({ color: '#d9141e', roughness: 0.35, metalness: 0.2 }),
    headlight: new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
    tail: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff1a2a').multiplyScalar(3.5), toneMapped: false }),
  };
}

const Wheel: React.FC<{ x: number; z: number; spin: number; m: Record<string, THREE.Material> }> = ({ x, z, spin, m }) => {
  const o = z > 0 ? 1 : -1;
  return (
    <group position={[x, 0.36, z]} rotation={[0, 0, -spin]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={m.tyre}><cylinderGeometry args={[0.36, 0.36, 0.28, 40]} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.1 * o]} material={m.disc}><cylinderGeometry args={[0.24, 0.24, 0.02, 40]} /></mesh>
      <mesh position={[0, 0, 0.15 * o]} material={m.silver}><torusGeometry args={[0.27, 0.018, 8, 48]} /></mesh>
      {/* 5 doubles branches argentées */}
      {Array.from({ length: 5 }, (_, i) => [-0.09, 0.09].map((d) => (
        <group key={i + '_' + d} position={[0, 0, 0.152 * o]} rotation={[0, 0, (i / 5) * Math.PI * 2]}>
          <mesh position={[d * 0.45, 0.16, 0]} rotation={[0, 0, -d * 0.6]} material={m.silver}><boxGeometry args={[0.035, 0.21, 0.02]} /></mesh>
        </group>
      )))}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.16 * o]} material={m.silver}><cylinderGeometry args={[0.06, 0.06, 0.02, 16]} /></mesh>
      <group rotation={[0, 0, spin]}><mesh position={[0.16, 0.12, 0.1 * o]} material={m.caliper}><boxGeometry args={[0.12, 0.2, 0.06]} /></mesh></group>
    </group>
  );
};

export const GTRouge: React.FC<{ m: Record<string, THREE.Material>; spin: number; lights: number }> = ({ m, spin, lights }) => {
  const body = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(bodyShape(), { depth: 1.74, bevelEnabled: true, bevelThickness: 0.17, bevelSize: 0.1, bevelSegments: 10, curveSegments: 30 });
    g.translate(0, 0, -0.87);
    return sculpt(g);
  }, []);
  const cabin = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(cabinShape(), { depth: 1.16, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.08, bevelSegments: 10, curveSegments: 24 });
    g.translate(0, 0, -0.58);
    return sculpt(g, 0.18);
  }, []);
  const hl = m.headlight as THREE.MeshBasicMaterial;
  hl.color.setRGB(0.6 + 3.4 * lights, 0.7 + 3.6 * lights, 0.8 + 4 * lights);
  return (
    <group>
      <mesh geometry={body} material={m.paint} />
      <mesh geometry={cabin} material={m.glass} />
            {/* grande calandre basse + lame */}
      <mesh position={[2.515, 0.36, 0]} rotation={[0, 0, 0.18]} material={m.black}><boxGeometry args={[0.05, 0.22, 1.36]} /></mesh>
      <mesh position={[2.47, 0.16, 0]} material={m.black}><boxGeometry args={[0.18, 0.03, 1.6]} /></mesh>
      {/* ouïes sur le capot */}
      {[-1, 1].map((sd) => <mesh key={'v' + sd} position={[1.75, 0.835, 0.38 * sd]} rotation={[0, 0.1 * sd, -0.13]} material={m.black}><boxGeometry args={[0.42, 0.02, 0.13]} /></mesh>)}
      {[-1, 1].map((sd) => (
        <group key={sd}>
          {/* phares étirés vers l'arrière */}
          <mesh position={[2.24, 0.72, 0.66 * sd]} rotation={[0, 0.55 * sd, -0.2]} material={m.headlight}><boxGeometry args={[0.55, 0.04, 0.12]} /></mesh>
          {/* prise d'air sur l'aile, derrière la roue avant */}
          <mesh position={[0.78, 0.56, 1.035 * sd]} rotation={[0, 0, -0.35]} material={m.black}><boxGeometry args={[0.6, 0.17, 0.03]} /></mesh>
          {/* rétroviseur */}
          <mesh position={[0.15, 1.06, 1.06 * sd]} material={m.paint}><boxGeometry args={[0.18, 0.09, 0.16]} /></mesh>
          {/* 2 feux ronds de chaque côté */}
          {[0.52, 0.76].map((zz) => (
            <group key={zz} position={[-2.49, 0.74, zz * sd]} rotation={[0, 0, Math.PI / 2]}>
              <mesh material={m.tail}><torusGeometry args={[0.075, 0.02, 8, 24]} /></mesh>
              <mesh material={m.black}><cylinderGeometry args={[0.06, 0.06, 0.03, 20]} /></mesh>
            </group>
          ))}
          {/* 2 sorties d'échappement de chaque côté */}
          {[0.42, 0.58].map((zz) => (
            <group key={'e' + zz} position={[-2.47, 0.33, zz * sd]} rotation={[0, 0, Math.PI / 2]}>
              <mesh material={m.chrome}><cylinderGeometry args={[0.062, 0.062, 0.12, 20, 1, true]} /></mesh>
              <mesh position={[0, 0.02, 0]} material={m.black}><cylinderGeometry args={[0.05, 0.05, 0.01, 20]} /></mesh>
            </group>
          ))}
        </group>
      ))}
      {/* diffuseur, bas de caisse */}
      <mesh position={[-2.42, 0.22, 0]} material={m.black}><boxGeometry args={[0.2, 0.08, 1.3]} /></mesh>
      {[-1, 1].map((sd) => <mesh key={'s' + sd} position={[0, 0.25, 1.03 * sd]} material={m.black}><boxGeometry args={[2.1, 0.06, 0.04]} /></mesh>)}
      {[[-1.40, 0.84], [-1.40, -0.84], [1.48, 0.82], [1.48, -0.82]].map(([x, z], i) => <Wheel key={i} x={x} z={z} spin={spin} m={m} />)}
    </group>
  );
};
