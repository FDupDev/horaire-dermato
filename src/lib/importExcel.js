// Lecture du classeur « Calendrier Dermato HCLM » (.xlsm) et traduction en données de l'app.
// Fonctionne dans le navigateur et dans Node (même code), à partir d'un classeur SheetJS.
import { serialVersISO, jourISO, ajouterJours } from './dates.js';

const FEUILLES_MOIS = ['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'];

export function normaliser(s) {
  return String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function libelleVersPoste(libelle, dow) {
  const n = normaliser(libelle);
  if (n === 'garde') return dow >= 6 ? 'GARDE_WE' : 'GARDE';
  if (n === 'gardewe') return 'GARDE_WE';
  return ({ hclm1: 'HCLM1', hclm2: 'HCLM2', medspe1: 'MEDSPE1', medspe2: 'MEDSPE2',
    staghclm: 'STAG_HCLM', stagiairehclm: 'STAG_HCLM', stagmedspe: 'STAG_MEDSPE', stagiairemedspe: 'STAG_MEDSPE' })[n] || null;
}

const estSerieDate = (v) => typeof v === 'number' && v > 30000 && v < 80000;

/**
 * Étape 1 : lecture brute. Retourne une liste de jours :
 * { date, dow, etiquettes: [texte], cases: { CODE_POSTE: texte } }
 */
export function lireClasseur(XLSX, wb) {
  const jours = [];
  for (const nomFeuille of wb.SheetNames) {
    const idxMois = FEUILLES_MOIS.indexOf(normaliser(nomFeuille));
    if (idxMois < 0) continue;
    const ws = wb.Sheets[nomFeuille];
    if (!ws['!ref']) continue;
    const plage = XLSX.utils.decode_range(ws['!ref']);
    const lignes = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true,
      range: { s: { r: 0, c: 0 }, e: plage.e } });
    const lignesDates = [];
    lignes.forEach((l, i) => { if ([0, 2, 4, 6, 8, 10, 12].every((c) => estSerieDate(l?.[c]))) lignesDates.push(i); });
    lignesDates.forEach((i, k) => {
      const fin = Math.min(k + 1 < lignesDates.length ? lignesDates[k + 1] : lignes.length, i + 14);
      for (let j = 0; j < 7; j++) {
        const c = 2 * j;
        const date = serialVersISO(lignes[i][c]);
        if (Number(date.slice(5, 7)) !== idxMois + 1) continue; // jours du mois voisin : ignorés
        const dow = jourISO(date);
        const etiquettes = [];
        for (const v of [lignes[i + 1]?.[c], lignes[i + 1]?.[c + 1]]) {
          if (typeof v === 'string' && v.trim() && !v.trim().endsWith(':')) etiquettes.push(v.trim());
        }
        const cases = {};
        for (let r = i + 1; r < fin; r++) {
          const lib = lignes[r]?.[c];
          if (typeof lib !== 'string' || !lib.trim().endsWith(':')) continue;
          const poste = libelleVersPoste(lib, dow);
          if (!poste) continue;
          const v = lignes[r][c + 1];
          cases[poste] = v == null ? '' : String(v).trim();
        }
        jours.push({ date, dow, etiquettes, cases });
      }
    });
  }
  jours.sort((a, b) => a.date.localeCompare(b.date));
  return jours;
}

/** Trouve la personne correspondant à un texte (« Dre Pennou », « Pennou », « Camille »). */
export function trouverPersonne(texte, personnes) {
  const n = normaliser(String(texte).replace(/^\s*(dre?|docteure?)\.?\s+/i, ''));
  if (!n) return null;
  for (const p of personnes) {
    const cles = [p.nom_affiche, p.nom, ...(p.alias || [])].filter(Boolean)
      .map((x) => normaliser(String(x).replace(/^\s*(dre?)\.?\s+/i, '')));
    if (cles.includes(n)) return p;
  }
  return null;
}

/** Étape 2 : traduit une case brute en affectation. Retourne null si la case est vide. */
export function interpreterCase(brut, poste, personnes) {
  let t = String(brut ?? '').trim();
  if (!t) return null;
  const a = { poste, texte: t, personne_id: null, portion: 'jour', statut: 'confirme', note: null, inconnu: false, niveau: null };
  if (/^x$/i.test(t)) { a.statut = 'aucun'; return a; }
  if (t === '?') { a.statut = 'a_confirmer'; return a; }
  if (/^prn$/i.test(t)) { a.statut = 'prn'; return a; }
  const portion = t.match(/\((am|pm)\)/i);
  if (portion) { a.portion = portion[1].toLowerCase(); t = t.replace(portion[0], '').trim(); }
  if (/\?\s*$/.test(t)) { a.statut = 'a_confirmer'; t = t.replace(/\?\s*$/, '').trim(); }
  if (/\s-\s*$/.test(t)) { a.note = 'Marqueur « - » dans l\'Excel (accueil du stagiaire? à confirmer)'; t = t.replace(/\s-\s*$/, '').trim(); }
  const niv = t.match(/\(?\b(R[1-5])\b[^)]*\)?|\bexterne\b/i);
  if (niv) a.niveau = /externe/i.test(niv[0]) ? 'Externe' : niv[1].toUpperCase();
  const p = trouverPersonne(t, personnes) || (niv ? trouverPersonne(t.replace(niv[0], '').trim(), personnes) : null);
  if (p) a.personne_id = p.id; else { a.inconnu = true; a.nom_lu = t; }
  return a;
}

function typeEtiquette(lib) {
  const n = normaliser(lib);
  if (n.startsWith('ferie')) return { type: 'ferie_hclm', ferme_hclm: true };
  if (n === 'sdm') return { type: 'sdm', ferme_hclm: true };
  if (n.startsWith('vacances') || n.startsWith('conge')) return { type: 'vacances', ferme_hclm: false };
  if (/congres|aad|amsdq|dermoscopie/.test(n)) return { type: 'congres', ferme_hclm: false };
  return { type: 'autre', ferme_hclm: false };
}

/** Étape 3 : construit les jours spéciaux (fusionne les étiquettes identiques sur des jours consécutifs). */
export function construireJoursSpeciaux(jours, personnes) {
  const res = [];
  for (const j of jours) {
    for (const lib of j.etiquettes) {
      const t = typeEtiquette(lib);
      let personne_id = null, debut = j.date, fin = j.date;
      if (t.type === 'vacances') {
        const m = lib.match(/^(?:vacances|cong[ée])\s+(\S+)/i);
        const p = m ? trouverPersonne(m[1], personnes) : null;
        personne_id = p?.id ?? null;
        if (j.dow === 7) fin = ajouterJours(j.date, 6); // inscrit sur le dimanche = toute la semaine
      }
      const prec = res.find((r) => r.libelle === lib && r.date_fin === ajouterJours(debut, -1));
      if (prec && t.type !== 'vacances') { prec.date_fin = fin; continue; }
      res.push({ date_debut: debut, date_fin: fin, libelle: lib, personne_id, ...t });
    }
  }
  return res;
}

/** Tout en un : classeur -> { periode_debut, periode_fin, affectations, jours_speciaux, inconnus } */
export function analyserClasseur(XLSX, wb, personnes) {
  const jours = lireClasseur(XLSX, wb);
  const affectations = [];
  const inconnus = new Map();
  for (const j of jours) {
    for (const [poste, brut] of Object.entries(j.cases)) {
      const a = interpreterCase(brut, poste, personnes);
      if (!a) continue;
      a.date = j.date;
      if (a.inconnu) {
        const k = a.nom_lu;
        if (!inconnus.has(k)) inconnus.set(k, { nom: k, niveau: a.niveau, poste, dates: [] });
        inconnus.get(k).dates.push(j.date);
      }
      affectations.push(a);
    }
  }
  const jours_speciaux = construireJoursSpeciaux(jours, personnes);
  const avecDonnees = jours.filter((j) => Object.values(j.cases).some((v) => v) || j.etiquettes.length);
  return {
    jours,
    periode_debut: avecDonnees[0]?.date ?? null,
    periode_fin: avecDonnees.at(-1)?.date ?? null,
    affectations,
    jours_speciaux,
    inconnus: [...inconnus.values()],
  };
}
