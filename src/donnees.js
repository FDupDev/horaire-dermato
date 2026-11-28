// Chargement de tout l'horaire (petit volume) + cache local pour la consultation hors ligne.
import { supabase } from './supabase.js';
const CLE_CACHE = 'horaire-cache-v1';

export function lireCache() {
  try { return JSON.parse(localStorage.getItem(CLE_CACHE) || 'null'); } catch { return null; }
}
export function viderCache() { try { localStorage.removeItem(CLE_CACHE); } catch { /* rien */ } }

async function toutLire(table, colonnes, ordre) {
  const res = [];
  for (let de = 0; ; de += 1000) {
    let q = supabase.from(table).select(colonnes).range(de, de + 999);
    if (ordre) q = q.order(ordre);
    const { data, error } = await q;
    if (error) throw error;
    res.push(...data);
    if (data.length < 1000) break;
  }
  return res;
}

export async function chargerTout() {
  const [postes, personnes, affectations, jours_speciaux, publications, avis] = await Promise.all([
    toutLire('postes', '*', 'ordre'),
    toutLire('personnes', 'id, nom_affiche, prenom, nom, titre, type, niveau, universite, couleur, role, actif, alias, dev', 'nom_affiche'),
    toutLire('affectations', 'id, date, poste, personne_id, texte, portion, statut, note', 'date'),
    toutLire('jours_speciaux', '*', 'date_debut'),
    toutLire('publications', 'id, periode_debut, periode_fin, fichier_nom, publie_le', 'publie_le'),
    toutLire('avis', 'id, cree_le, type, date, postes, site, personne_id, raison_categorie, statut, remplacant_id, traite_le', 'date'),
  ]);
  const d = { postes, personnes, affectations, jours_speciaux, publications, avis, charge_le: new Date().toISOString() };
  try { localStorage.setItem(CLE_CACHE, JSON.stringify(d)); } catch { /* espace plein : tant pis */ }
  return d;
}

/** Index pratique : date -> liste d'affectations */
export function indexer(d) {
  const parDate = new Map();
  for (const a of d.affectations) {
    if (!parDate.has(a.date)) parDate.set(a.date, []);
    parDate.get(a.date).push(a);
  }
  const personnes = new Map(d.personnes.map((p) => [p.id, p]));
  const dates = [...parDate.keys()].sort();
  return { parDate, personnes, premiere: dates[0] ?? null, derniere: dates.at(-1) ?? null };
}

export function joursSpeciauxDu(d, date) {
  return d.jours_speciaux.filter((j) => j.date_debut <= date && date <= j.date_fin);
}
