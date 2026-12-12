// Prépare la carte du monde (Natural Earth 1:50m via le paquet npm world-atlas).
// Natural Earth range la Crimée dans la Russie (tracé « de facto ») : on la rattache à l'Ukraine,
// frontière reconnue par l'ONU (résolution 68/262) et par la France.
// Usage : node carte.mjs countries-50m.json sortie.json
import fs from 'fs';
import { feature } from '../../le-sommet-3d/node_modules/topojson-client/src/index.js';
import { geoContains } from '../../le-sommet-3d/node_modules/d3-geo/src/index.js';
const topo = JSON.parse(fs.readFileSync(process.argv[2]));
const geoms = topo.objects.countries.geometries;
const rus = geoms.find((g) => g.properties.name === 'Russia'), ukr = geoms.find((g) => g.properties.name === 'Ukraine');
const crimee = [34.1, 45.0];
const idx = rus.arcs.findIndex((poly) => geoContains(feature(topo, { type: 'Polygon', arcs: poly }), crimee));
if (idx < 0) throw new Error('Crimée introuvable');
const poly = rus.arcs.splice(idx, 1)[0];
if (ukr.type === 'Polygon') { ukr.type = 'MultiPolygon'; ukr.arcs = [ukr.arcs]; }
ukr.arcs.push(poly);
const fc = feature(topo, topo.objects.countries);
const f = (n) => fc.features.filter((x) => geoContains(x, crimee)).map((x) => x.properties.name);
console.log('Crimée ->', f());
fs.writeFileSync(process.argv[3], JSON.stringify(topo));
