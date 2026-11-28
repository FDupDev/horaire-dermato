import React, { useState } from 'react';
import { MOIS, ajouterJours, jourISO, aujourdhui, majuscule } from '../lib/dates.js';
import { hclmFerme } from '../lib/regles.js';
import { joursSpeciauxDu } from '../donnees.js';

export default function Mois({ d, idx, date, setDate, allerJour }) {
  const [filtre, setFiltre] = useState('TOUT');
  const [a, m] = date.split('-').map(Number);
  const premier = `${a}-${String(m).padStart(2, '0')}-01`;
  const dernier = ajouterJours(m === 12 ? `${a + 1}-01-01` : `${a}-${String(m + 1).padStart(2, '0')}-01`, -1);
  const cases = [];
  for (let i = 1; i < jourISO(premier) && i <= 5; i++) cases.push(null);
  for (let j = premier; j <= dernier; j = ajouterJours(j, 1)) if (jourISO(j) <= 5) cases.push(j);
  const ajd = aujourdhui();
  const changerMois = (n) => {
    const nm = m + n; const na = a + Math.floor((nm - 1) / 12); const mm = ((nm - 1) % 12 + 12) % 12 + 1;
    setDate(`${na}-${String(mm).padStart(2, '0')}-01`);
  };
  const court = (p) => p.nom || p.nom_affiche.replace(/^Dre? /, '');
  // Une ligne : étiquette du site (H ou M), puis le nom. Plein = HCLM (+ garde), contour = MedSpe.
  const ligne = (x, site, cle) => {
    if (!x || x.statut === 'aucun') return null;
    const p = x.personne_id ? idx.personnes.get(x.personne_id) : null;
    if (!p && x.statut === 'confirme' && !x.texte) return null;
    const couleur = p?.couleur || '#a15c00';
    const txt = p ? court(p) : x.statut === 'prn' ? 'prn' : x.texte && x.texte !== '?' ? x.texte : '?';
    const style = site === 'H' ? { background: couleur, color: '#fff' } : { background: 'var(--carte)', color: 'var(--texte)', boxShadow: `inset 3px 0 0 ${couleur}`, border: `1px solid ${couleur}` };
    return (
      <div key={cle} className={`barre site-${site}`} style={style}>
        <span className="tag-site">{site}</span>{txt}{x.statut === 'a_confirmer' && txt !== '?' ? '?' : ''}{x.portion !== 'jour' ? ` ${x.portion.toUpperCase()}` : ''}
      </div>
    );
  };
  const medecins = d.personnes.filter((p) => p.type === 'medecin' && p.actif);
  return (
    <div>
      <div className="entete">
        <button className="rond" onClick={() => changerMois(-1)} aria-label="Mois précédent">‹</button>
        <h1>{majuscule(MOIS[m - 1])} {a}</h1>
        <button className="rond" onClick={() => changerMois(1)} aria-label="Mois suivant">›</button>
      </div>
      <div className="segments" role="tablist">
        {[['TOUT', 'Tout'], ['HCLM', 'HCLM + garde'], ['MEDSPE', 'MedSpe']].map(([k, l]) => (
          <button key={k} className={filtre === k ? 'actif' : ''} onClick={() => setFiltre(k)}>{l}</button>
        ))}
      </div>
      <div className="grille">
        {['lun', 'mar', 'mer', 'jeu', 'ven'].map((j) => <div key={j} className="tete">{j}</div>)}
        {cases.map((j, i) => {
          if (!j) return <div key={'v' + i} className="case-mois hors" />;
          const l = idx.parDate.get(j) || [];
          const get = (c) => l.find((x) => x.poste === c);
          const ferme = hclmFerme(j, d.jours_speciaux);
          const sp = joursSpeciauxDu(d, j).filter((s) => s.type !== 'vacances');
          const g = get('GARDE'), h = get('HCLM1');
          const hclmX = g?.statut === 'aucun' || h?.statut === 'aucun';
          const hVide = !ferme && !hclmX && l.length > 0 && !(g?.personne_id || h?.personne_id || g?.statut === 'a_confirmer');
          const stag = ['STAG_HCLM', 'STAG_MEDSPE'].map(get).filter((x) => x && (x.personne_id || x.texte));
          return (
            <button key={j} className={`case-mois${j === ajd ? ' ajd' : ''}`} onClick={() => allerJour(j)}>
              <span className="num">{Number(j.slice(8))}{sp.length > 0 && !ferme ? <span className="evt"> {sp[0].libelle}</span> : null}</span>
              {filtre !== 'MEDSPE' && (ferme ? <div className="ferme">{sp[0]?.libelle?.includes('FÉRIÉ') ? 'Férié' : sp[0]?.libelle || 'Fermé'}</div>
                : hclmX ? <div className="ferme">HCLM fermé</div>
                : hVide ? <div className="ferme">Garde vide</div>
                : <>{ligne(g || h, 'H', 'g')}{h && g && h.personne_id && h.personne_id !== g.personne_id ? ligne(h, 'H', 'h') : null}</>)}
              {filtre !== 'HCLM' && ['MEDSPE1', 'MEDSPE2'].map((c) => ligne(get(c), 'M', c))}
              {filtre === 'TOUT' && stag.length > 0 && <div className="stag">+ {stag.length} stagiaire{stag.length > 1 ? 's' : ''}</div>}
            </button>
          );
        })}
      </div>
      <div className="carte" style={{ marginTop: 12 }}>
        <h2>Comment lire</h2>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 8, fontSize: 13 }}>
          <span className="barre" style={{ background: '#1e63c8', color: '#fff', display: 'inline-block' }}><span className="tag-site">H</span>Nom</span>
          <span>= à HCLM et de garde</span>
          <span className="barre" style={{ border: '1px solid #1e63c8', boxShadow: 'inset 3px 0 0 #1e63c8', display: 'inline-block' }}><span className="tag-site">M</span>Nom</span>
          <span>= à MedSpe</span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          {medecins.map((p) => <span key={p.id} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><span className="pastille" style={{ background: p.couleur }} />{p.nom_affiche}</span>)}
        </div>
        <p className="petit" style={{ marginBottom: 0 }}>« ? » = à confirmer. Pas de M = personne du groupe à MedSpe. Touche une journée pour le détail. Fins de semaine masquées.</p>
      </div>
    </div>
  );
}
