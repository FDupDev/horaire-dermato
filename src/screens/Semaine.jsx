import React from 'react';
import { ajouterJours, lundiDe, formatLong, formatCourt, aujourdhui, majuscule } from '../lib/dates.js';
import { joursSpeciauxDu } from '../donnees.js';
import { TYPES_JOUR } from '../commun.jsx';
import { hclmFerme } from '../lib/regles.js';

function Court({ a, idx, site }) {
  if (!a) return null;
  if (a.statut === 'aucun') return null;
  const p = a.personne_id ? idx.personnes.get(a.personne_id) : null;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, marginRight: 10 }}>
      {p && <span className="pastille" style={{ background: p.couleur || '#8895a7' }} />}
      <span>{p ? p.nom_affiche.replace(/^Dre? /, '') : a.statut === 'prn' ? 'prn' : (a.texte && a.texte !== '?' ? a.texte : '?')}{a.portion !== 'jour' ? ` (${a.portion.toUpperCase()})` : ''}{a.statut === 'a_confirmer' ? ' ?' : ''}</span>
    </span>
  );
}

export default function Semaine({ d, idx, date, setDate, allerJour }) {
  const lundi = lundiDe(date);
  const jours = [0, 1, 2, 3, 4].map((i) => ajouterJours(lundi, i));
  const ajd = aujourdhui();
  return (
    <div>
      <div className="entete">
        <button className="rond" onClick={() => setDate(ajouterJours(lundi, -7))} aria-label="Semaine précédente">‹</button>
        <h1>Semaine du {formatCourt(lundi).replace(/^\S+ /, '')}</h1>
        <button className="rond" onClick={() => setDate(ajouterJours(lundi, 7))} aria-label="Semaine suivante">›</button>
      </div>
      {jours.map((j) => {
        const l = idx.parDate.get(j) || [];
        const get = (c) => l.find((a) => a.poste === c);
        const sp = joursSpeciauxDu(d, j);
        const ferme = hclmFerme(j, d.jours_speciaux);
        const g = get('GARDE'), h = get('HCLM1');
        const hclmVide = !ferme && (!g || (!g.personne_id && g.statut !== 'aucun'));
        const medspe = ['MEDSPE1', 'MEDSPE2'].map(get).filter((a) => a && a.statut !== 'aucun');
        const stag = ['STAG_HCLM', 'STAG_MEDSPE'].map(get).filter(Boolean);
        return (
          <button key={j} className="jour-semaine" onClick={() => allerJour(j)} style={j === ajd ? { outline: '2px solid var(--accent)' } : null}>
            <div className="titre">
              <span>{majuscule(formatLong(j).replace(/ \d{4}$/, ''))}</span>
              {sp.map((s) => <span key={s.id} className={`badge ${TYPES_JOUR[s.type]?.classe}`}>{s.libelle}</span>)}
            </div>
            <div className="ligne-site"><span className="site">HCLM</span>
              <span>{ferme || g?.statut === 'aucun' ? <span className="vide">Fermé</span> : hclmVide ? <span className="badge b-rouge">Garde à combler</span> : <>
                <Court a={g} idx={idx} />{h && h.personne_id !== g?.personne_id && <><span className="petit">HCLM1 : </span><Court a={h} idx={idx} /></>}
                <span className="petit">garde</span></>}
              </span>
            </div>
            <div className="ligne-site"><span className="site">MedSpe</span>
              <span>{medspe.length ? medspe.map((a) => <Court key={a.poste} a={a} idx={idx} />) : <span className="vide">Personne du groupe</span>}</span>
            </div>
            {stag.length > 0 && <div className="ligne-site"><span className="site">Stag.</span><span>{stag.map((a) => <Court key={a.poste} a={a} idx={idx} />)}</span></div>}
          </button>
        );
      })}
      <p className="petit centre">Touche une journée pour le détail.</p>
    </div>
  );
}
