// Usage : node scripts/analyser.mjs fichier.xlsm  -> résumé + alertes (test du lecteur)
import XLSX from 'xlsx';
import { readFileSync } from 'node:fs';
import { analyserClasseur } from '../src/lib/importExcel.js';
import { verifier } from '../src/lib/regles.js';
import { PERSONNES_TEST as PERSONNES } from './personnes-test.mjs';
const _ancien = [
  { id: 'D1', nom_affiche: 'Dre Desrochers', nom: 'Desrochers', alias: ['Desrochers', 'Julie'] },
  { id: 'D2', nom_affiche: 'Dre Pennou', nom: 'Pennou', alias: ['Pennou', 'Camille'] },
  { id: 'D3', nom_affiche: 'Dre Belmesk', nom: 'Belmesk', alias: ['Belmesk', 'Lina'] },
  { id: 'D4', nom_affiche: 'Dr Caudrelier', nom: 'Caudrelier', alias: ['Caudrelier', 'Nicolas'] },
];
const wb = XLSX.read(readFileSync(process.argv[2]), { type: 'buffer' });
const r = analyserClasseur(XLSX, wb, PERSONNES);
const al = verifier({ affectations: r.affectations, joursSpeciaux: r.jours_speciaux, personnes: PERSONNES });
if (process.argv[3] === '--json') { console.log(JSON.stringify({ ...r, jours: undefined, alertes: al })); process.exit(0); }
console.log('Période', r.periode_debut, r.periode_fin, 'jours', r.jours.length, 'affectations', r.affectations.length);
console.log('Statuts', Object.entries(r.affectations.reduce((m, a) => (m[a.statut] = (m[a.statut] || 0) + 1, m), {})));
console.log('Inconnus', r.inconnus);
console.log('Jours spéciaux'); for (const j of r.jours_speciaux) console.log(' ', j.date_debut, j.date_fin, j.type, j.libelle, j.personne_id ?? '');
console.log('Alertes', al.length); for (const a of al) console.log(' ', a.date, a.code, a.message);
