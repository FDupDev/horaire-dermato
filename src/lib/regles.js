// Vérifications de l'horaire (section 3.3 du plan). Les mêmes règles servent à l'import et à l'affichage.
import { jourISO } from './dates.js';

const SITE = { GARDE: 'HCLM', HCLM1: 'HCLM', HCLM2: 'HCLM', STAG_HCLM: 'HCLM', MEDSPE1: 'MEDSPE', MEDSPE2: 'MEDSPE', STAG_MEDSPE: 'MEDSPE', GARDE_WE: 'HCLM' };
const chevauche = (p1, p2) => p1 === 'jour' || p2 === 'jour' || p1 === p2;

export function hclmFerme(date, joursSpeciaux) {
  return joursSpeciaux.some((j) => j.ferme_hclm && j.date_debut <= date && date <= j.date_fin);
}

/** affectations : [{date, poste, personne_id, statut, portion, inconnu?}] ; retourne [{date, code, gravite, message}] */
export function verifier({ affectations, joursSpeciaux, personnes, debut, fin }) {
  const nom = (id) => personnes.find((p) => p.id === id)?.nom_affiche ?? '?';
  const parJour = new Map();
  for (const a of affectations) {
    if (!parJour.has(a.date)) parJour.set(a.date, []);
    parJour.get(a.date).push(a);
  }
  const alertes = [];
  const dates = [...parJour.keys()].sort();
  const d1 = debut ?? dates[0], d2 = fin ?? dates.at(-1);
  for (const date of dates) {
    if (date < d1 || date > d2) continue;
    const liste = parJour.get(date);
    const get = (code) => liste.find((a) => a.poste === code);
    const dow = jourISO(date);
    const ferme = hclmFerme(date, joursSpeciaux);
    if (dow <= 5) {
      const g = get('GARDE'), h = get('HCLM1');
      const fermeX = h?.statut === 'aucun' || g?.statut === 'aucun';
      if (!ferme && !fermeX) {
        if (!g || (!g.personne_id && g.statut !== 'decouvert_accepte' && !g.inconnu))
          alertes.push({ date, code: g?.statut === 'a_confirmer' ? 'A_CONFIRMER' : 'DECOUVERTURE', gravite: g?.statut === 'a_confirmer' ? 'avertissement' : 'conflit',
            message: g?.statut === 'a_confirmer' ? 'Garde à confirmer (« ? »)' : 'Garde vide un jour ouvert' });
        if (!h || (!h.personne_id && !h.inconnu))
          alertes.push({ date, code: h?.statut === 'a_confirmer' ? 'A_CONFIRMER' : 'DECOUVERTURE', gravite: h?.statut === 'a_confirmer' ? 'avertissement' : 'conflit',
            message: h?.statut === 'a_confirmer' ? 'HCLM1 à confirmer (« ? »)' : 'HCLM1 vide un jour ouvert' });
      }
      if (g?.personne_id && h?.personne_id && g.personne_id !== h.personne_id)
        alertes.push({ date, code: 'GARDE_DIFF_HCLM1', gravite: 'avertissement', message: `Garde (${nom(g.personne_id)}) différente de HCLM1 (${nom(h.personne_id)})` });
      if (ferme && h?.personne_id)
        alertes.push({ date, code: 'HCLM_FERME', gravite: 'avertissement', message: `${nom(h.personne_id)} inscrit(e) à HCLM un jour fermé (férié ou SDM)` });
      for (const a of liste) if (a.statut === 'a_confirmer' && a.personne_id)
        alertes.push({ date, code: 'A_CONFIRMER', gravite: 'avertissement', message: `${nom(a.personne_id)} à confirmer (${a.poste})` });
    }
    const vus = new Set();
    for (const a of liste) {
      if (!a.personne_id || a.poste === 'GARDE') continue;
      for (const b of liste) {
        if (b === a || !b.personne_id || b.personne_id !== a.personne_id || b.poste === 'GARDE') continue;
        if (SITE[a.poste] !== SITE[b.poste] && chevauche(a.portion, b.portion)) {
          const k = [a.personne_id, date].join();
          if (!vus.has(k)) { vus.add(k); alertes.push({ date, code: 'DOUBLE_SITE', gravite: 'conflit', message: `${nom(a.personne_id)} à HCLM et à MedSpe la même journée` }); }
        }
      }
    }
    for (const a of liste) {
      if (!a.personne_id || a.statut === 'aucun') continue;
      const vac = joursSpeciaux.find((j) => j.type === 'vacances' && j.personne_id === a.personne_id && j.date_debut <= date && date <= j.date_fin);
      if (vac) alertes.push({ date, code: 'EN_VACANCES', gravite: 'conflit', message: `${nom(a.personne_id)} est en vacances ce jour-là (${vac.libelle})` });
    }
    for (const a of liste) if (a.inconnu)
      alertes.push({ date, code: 'NOM_INCONNU', gravite: 'conflit', message: `Nom inconnu : « ${a.nom_lu} » (${a.poste})` });
  }
  return alertes;
}
