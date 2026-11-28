import React from 'react';

export const SITES = [
  { code: 'HCLM', nom: 'HCLM' },
  { code: 'MEDSPE', nom: 'MedSpe' },
];
export const TYPES_JOUR = {
  ferie_hclm: { classe: 'b-rouge', prefixe: '' },
  sdm: { classe: 'b-violet', prefixe: '' },
  congres: { classe: 'b-bleu', prefixe: '' },
  vacances: { classe: 'b-vert', prefixe: '' },
  autre: { classe: 'b-ambre', prefixe: '' },
};

export function Nom({ p, portion }) {
  if (!p) return null;
  return (
    <>
      <span className="pastille" style={{ background: p.couleur || '#8895a7' }} aria-hidden="true" />
      <span>{p.nom_affiche}{p.niveau ? ` (${p.niveau})` : ''}</span>
      {portion && portion !== 'jour' && <span className="badge b-bleu">{portion.toUpperCase()} seulement</span>}
    </>
  );
}

/** Rendu d'une case (affectation) selon le poste et son statut */
export function ValeurCase({ a, poste, personnes, obligatoireOuvert }) {
  if (!a || (!a.personne_id && a.statut === 'confirme' && !a.texte)) {
    if (obligatoireOuvert) return <span className="badge b-rouge">Non assigné</span>;
    return <span className="vide">—</span>;
  }
  const p = a.personne_id ? personnes.get(a.personne_id) : null;
  if (a.statut === 'aucun') {
    return <span className="vide">{poste.site === 'HCLM' ? 'Fermé' : 'Personne du groupe'}</span>;
  }
  if (a.statut === 'decouvert_accepte') return <span className="badge b-rouge">DÉCOUVERT</span>;
  return (
    <>
      {p ? <Nom p={p} portion={a.portion} /> : a.statut === 'prn' ? <span>Au besoin (prn)</span> : a.texte && a.texte !== '?' ? <span>{a.texte}</span> : <span className="vide">À décider</span>}
      {a.statut === 'a_confirmer' && <span className="badge b-ambre">à confirmer</span>}
      {a.statut === 'prn' && p && <span className="badge b-bleu">prn</span>}
      {a.note && <span className="note">{a.note}</span>}
    </>
  );
}
