import test from 'node:test';
import assert from 'node:assert/strict';
import { interpreterCase, trouverPersonne, construireJoursSpeciaux } from '../src/lib/importExcel.js';
import { verifier } from '../src/lib/regles.js';

const P = [
  { id: 'D1', nom_affiche: 'Dre Desrochers', nom: 'Desrochers', alias: ['Julie'] },
  { id: 'D2', nom_affiche: 'Dre Pennou', nom: 'Pennou', alias: ['Camille'] },
  { id: 'D3', nom_affiche: 'Dre Belmesk', nom: 'Belmesk', alias: ['Lina'] },
  { id: 'D4', nom_affiche: 'Dr Caudrelier', nom: 'Caudrelier', alias: ['Nicolas'] },
];

test('noms et alias', () => {
  assert.equal(trouverPersonne('Dre Pennou', P).id, 'D2');
  assert.equal(trouverPersonne('pennou', P).id, 'D2');
  assert.equal(trouverPersonne('Lina', P).id, 'D3');
  assert.equal(trouverPersonne('Inconnu', P), null);
});

test('cases spéciales de l\'Excel', () => {
  assert.equal(interpreterCase('x', 'MEDSPE2', P).statut, 'aucun');
  assert.equal(interpreterCase('X', 'HCLM1', P).statut, 'aucun');
  assert.equal(interpreterCase('', 'HCLM1', P), null);
  assert.equal(interpreterCase('?', 'GARDE', P).statut, 'a_confirmer');
  const pm = interpreterCase('Dre Pennou (PM)', 'HCLM1', P);
  assert.equal(pm.portion, 'pm'); assert.equal(pm.personne_id, 'D2');
  const q = interpreterCase('Dr Caudrelier?', 'GARDE', P);
  assert.equal(q.statut, 'a_confirmer'); assert.equal(q.personne_id, 'D4');
  const m = interpreterCase('Dre Pennou -', 'MEDSPE1', P);
  assert.equal(m.personne_id, 'D2'); assert.ok(m.note);
  const s = interpreterCase('Anya B. Fillion (R2)', 'STAG_HCLM', P);
  assert.equal(s.inconnu, true); assert.equal(s.niveau, 'R2');
});

test('vacances inscrites le dimanche = toute la semaine', () => {
  const js = construireJoursSpeciaux([{ date: '2027-02-07', dow: 7, etiquettes: ['Vacances Lina S1'], cases: {} }], P);
  assert.deepEqual([js[0].date_debut, js[0].date_fin, js[0].personne_id, js[0].type], ['2027-02-07', '2027-02-13', 'D3', 'vacances']);
});

test('règles : découverture, garde différente, double site', () => {
  const a = [
    { date: '2027-04-14', poste: 'MEDSPE1', personne_id: 'D2', statut: 'confirme', portion: 'jour' },
    { date: '2027-03-25', poste: 'GARDE', personne_id: 'D4', statut: 'confirme', portion: 'jour' },
    { date: '2027-03-25', poste: 'HCLM1', personne_id: 'D1', statut: 'confirme', portion: 'jour' },
    { date: '2027-04-13', poste: 'GARDE', personne_id: 'D2', statut: 'confirme', portion: 'jour' },
    { date: '2027-04-13', poste: 'HCLM1', personne_id: 'D2', statut: 'confirme', portion: 'jour' },
    { date: '2027-04-13', poste: 'MEDSPE1', personne_id: 'D2', statut: 'confirme', portion: 'jour' },
  ];
  const codes = verifier({ affectations: a, joursSpeciaux: [], personnes: P }).map((x) => `${x.date} ${x.code}`);
  assert.ok(codes.includes('2027-04-14 DECOUVERTURE'));
  assert.ok(codes.includes('2027-03-25 GARDE_DIFF_HCLM1'));
  assert.ok(codes.includes('2027-04-13 DOUBLE_SITE'));
});
