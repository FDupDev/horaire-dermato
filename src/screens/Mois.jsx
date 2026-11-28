import React, { useState } from 'react';
import { MOIS, ajouterJours, jourISO, aujourdhui, majuscule } from '../lib/dates.js';
import { hclmFerme } from '../lib/regles.js';
import { joursSpeciauxDu } from '../donnees.js';

export default function Mois({ d, idx, date, setDate, allerJour }) {
  const [filtre, setFiltre] = useState('HCLM');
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
  const barre = (x, ferme) => {
    if (!x) return null;
    if (x.statut === 'aucun') return filtre === 'HCLM' || ferme ? <div className="ferme">Fermé</div> : null;
    const p = x.personne_id ? idx.personnes.get(x.personne_id) : null;
    if (!p) return <div className="barre" style={{ background: '#a15c00' }}>{x.statut === 'prn' ? 'prn' : '?'}</div>;
    return <div className="barre" style={{ background: p.couleur || '#8895a7' }}>{p.nom || p.nom_affiche}{x.statut === 'a_confirmer' ? '?' : ''}</div>;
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
        {[['HCLM', 'Garde HCLM'], ['MEDSPE', 'MedSpe'], ['TOUT', 'Tout']].map(([k, l]) => (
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
          const g = get('GARDE');
          return (
            <button key={j} className={`case-mois${j === ajd ? ' ajd' : ''}`} onClick={() => allerJour(j)}>
              <span className="num">{Number(j.slice(8))}</span>
              {(filtre === 'HCLM' || filtre === 'TOUT') && (ferme ? <div className="ferme">{sp[0]?.libelle?.includes('FÉRIÉ') ? 'Férié' : sp[0]?.libelle || 'Fermé'}</div>
                : g ? barre(g, false) : l.length ? <div className="ferme">vide</div> : null)}
              {(filtre === 'MEDSPE' || filtre === 'TOUT') && ['MEDSPE1', 'MEDSPE2'].map((c) => <React.Fragment key={c}>{barre(get(c), false)}</React.Fragment>)}
            </button>
          );
        })}
      </div>
      <div className="carte" style={{ marginTop: 12 }}>
        <h2>Légende</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          {medecins.map((p) => <span key={p.id} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><span className="pastille" style={{ background: p.couleur }} />{p.nom_affiche}</span>)}
        </div>
        <p className="petit" style={{ marginBottom: 0 }}>« ? » = à confirmer. Les fins de semaine sont masquées (pas de garde pour l'instant).</p>
      </div>
    </div>
  );
}
