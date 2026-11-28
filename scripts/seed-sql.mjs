// Génère le SQL d'import initial (données 2027) à partir du classeur. Usage : node scripts/seed-sql.mjs fichier.xlsm > seed.sql
import XLSX from 'xlsx';
import { readFileSync } from 'node:fs';
import { analyserClasseur } from '../src/lib/importExcel.js';
import { PERSONNES_TEST } from './personnes-test.mjs';
const wb = XLSX.read(readFileSync(process.argv[2]), { type: 'buffer' });
const r = analyserClasseur(XLSX, wb, PERSONNES_TEST);
const q = (v) => (v == null ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const pid = (id) => (id ? `(select id from public.personnes where nom_affiche = ${q(PERSONNES_TEST.find((p) => p.id === id).nom_affiche)})` : 'null');
const out = [];
out.push(`with pub as (insert into public.publications(periode_debut, periode_fin, fichier_nom, resume) values (${q(r.periode_debut)}, ${q(r.periode_fin)}, 'Calendrier Dermato HCLM - 2027.xlsm', '{"source":"import initial"}') returning id)`);
out.push(`, a as (insert into public.affectations(date, poste, personne_id, texte, portion, statut, note, source, publication_id) values`);
out.push(r.affectations.map((a) => `(${q(a.date)}, ${q(a.poste)}, ${pid(a.personne_id)}, ${q(a.texte)}, ${q(a.portion)}, ${q(a.statut)}, ${q(a.note)}, 'import', (select id from pub))`).join(',\n'));
out.push(`returning 1)`);
out.push(`insert into public.jours_speciaux(date_debut, date_fin, type, libelle, ferme_hclm, personne_id, publication_id) values`);
out.push(r.jours_speciaux.map((j) => `(${q(j.date_debut)}, ${q(j.date_fin)}, ${q(j.type)}, ${q(j.libelle)}, ${j.ferme_hclm}, ${pid(j.personne_id)}, (select id from pub))`).join(',\n') + ';');
console.log(out.join('\n'));
