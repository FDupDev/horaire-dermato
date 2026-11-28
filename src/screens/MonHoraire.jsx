import React, { useMemo, useState } from 'react';
import { formatCourt, aujourdhui, jourISO, MOIS, majuscule } from '../lib/dates.js';

const LIB = { GARDE: 'Garde', HCLM1: 'HCLM1', HCLM2: 'HCLM2', MEDSPE1: 'MedSpe1', MEDSPE2: 'MedSpe2', STAG_HCLM: 'Stage HCLM', STAG_MEDSPE: 'Stage MedSpe' };

export default function MonHoraire({ d, idx, profil, allerJour }) {
  const horaireables = d.personnes.filter((p) => p.actif && p.type !== 'lecteur');
  const defaut = horaireables.find((p) => p.id === profil?.id)?.id ?? horaireables[0]?.id;
  const [qui, setQui] = useState(defaut);
  const [passe, setPasse] = useState(false);
  const ajd = aujourdhui();
  const debutVue = idx.premiere && ajd < idx.premiere ? idx.premiere : ajd;

  const jours = useMemo(() => {
    const m = new Map();
    for (const a of d.affectations) {
      if (a.personne_id !== qui || a.statut === 'aucun') continue;
      if (!m.has(a.date)) m.set(a.date, []);
      m.get(a.date).push(a);
    }
    return [...m.entries()].sort(([x], [y]) => x.localeCompare(y));
  }, [d, qui]);

  const annee = (debutVue || ajd).slice(0, 4);
  const stats = useMemo(() => {
    let gardes = 0, vendredis = 0, medspe = 0;
    for (const [date, l] of jours) {
      if (!date.startsWith(annee)) continue;
      if (l.some((a) => a.poste === 'GARDE')) gardes++;
      if (jourISO(date) === 5 && l.some((a) => a.poste === 'GARDE' || a.poste === 'HCLM1')) vendredis++;
      if (l.some((a) => a.poste.startsWith('MEDSPE'))) medspe++;
    }
    return { gardes, vendredis, medspe };
  }, [jours, annee]);

  const visibles = jours.filter(([date]) => (passe ? true : date >= debutVue));
  let moisCourant = '';
  return (
    <div>
      <div className="entete"><h1>Mon horaire</h1></div>
      <label className="etiquette" htmlFor="qui">Horaire de</label>
      <select id="qui" className="champ" value={qui} onChange={(e) => setQui(e.target.value)}>
        {horaireables.map((p) => <option key={p.id} value={p.id}>{p.nom_affiche}{p.id === profil?.id ? ' (moi)' : ''}</option>)}
      </select>
      <div className="stats" style={{ marginTop: 12 }}>
        <div className="stat"><b>{stats.gardes}</b><span>gardes en {annee}</span></div>
        <div className="stat"><b>{stats.vendredis}</b><span>vendredis HCLM</span></div>
        <div className="stat"><b>{stats.medspe}</b><span>jours MedSpe</span></div>
      </div>
      <div className="carte">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0 }}>{passe ? 'Toutes mes journées' : 'Prochaines journées'}</h2>
          <button className="lien" onClick={() => setPasse(!passe)}>{passe ? 'Masquer le passé' : 'Voir le passé'}</button>
        </div>
        {visibles.length === 0 && <p className="vide">Aucune journée à venir dans l'horaire publié.</p>}
        {visibles.map(([date, l]) => {
          const m = date.slice(0, 7); const entete = m !== moisCourant; moisCourant = m;
          const postes = l.map((a) => a.poste);
          let txt = postes.includes('GARDE') && postes.includes('HCLM1') ? 'HCLM1 + Garde' : postes.map((c) => LIB[c] || c).join(', ');
          const pm = l.find((a) => a.portion !== 'jour');
          return (
            <React.Fragment key={date}>
              {entete && <div className="petit" style={{ marginTop: 10, fontWeight: 650 }}>{majuscule(MOIS[Number(m.slice(5)) - 1])} {m.slice(0, 4)}</div>}
              <button className="liste-item" style={{ width: '100%', background: 'none', border: 0, borderTop: '1px solid var(--ligne)', textAlign: 'left', padding: '10px 0' }} onClick={() => allerJour(date)}>
                <span className="quand">{majuscule(formatCourt(date).replace(/ \S+$/, ''))}</span>
                <span style={{ flex: 1 }}>{txt}{pm ? ` (${pm.portion.toUpperCase()})` : ''}</span>
                {l.some((a) => a.statut === 'a_confirmer') && <span className="badge b-ambre">à confirmer</span>}
              </button>
            </React.Fragment>
          );
        })}
      </div>
      <p className="petit">Les demandes de retrait et d'ajout arrivent dans la prochaine version.</p>
    </div>
  );
}
