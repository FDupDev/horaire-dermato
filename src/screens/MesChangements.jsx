import React, { useState } from 'react';
import { supabase } from '../supabase.js';
import { formatLong, jourISO } from '../lib/dates.js';

export const RAISONS = [
  ['vacances', 'Vacances'], ['congres', 'Congrès'], ['formation', 'Formation'], ['conge_personnel', 'Congé personnel'], ['autre', 'Autre'],
];
export const LIB_RAISON = Object.fromEntries(RAISONS);
const SITE_DE = { GARDE: 'HCLM', HCLM1: 'HCLM', HCLM2: 'HCLM', STAG_HCLM: 'HCLM', MEDSPE1: 'MEDSPE', MEDSPE2: 'MEDSPE', STAG_MEDSPE: 'MEDSPE' };

/** Feuille « Me retirer » ou « M'ajouter » pour la personne elle-même. */
export default function MesChangements({ d, idx, date, moi, agirComme, mode, posteInitial, site, fermer, apres }) {
  const liste = idx.parDate.get(date) || [];
  const mesCases = liste.filter((a) => a.personne_id === moi.id);
  const libelle = (code) => d.postes.find((p) => p.code === code)?.libelle || code;
  const [coches, setCoches] = useState(() => {
    if (!posteInitial) return mesCases.map((a) => a.id);
    const lies = posteInitial === 'HCLM1' || posteInitial === 'GARDE' ? ['HCLM1', 'GARDE'] : [posteInitial];
    return mesCases.filter((a) => lies.includes(a.poste)).map((a) => a.id);
  });
  const [raison, setRaison] = useState('');
  const [note, setNote] = useState('');
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState('');

  const stagiaire = ['resident', 'externe'].includes(moi.type);
  const dow = jourISO(date);
  const libres = d.postes.filter((p) => p.actif && p.jours.includes(dow) && p.site === site && p.pour_stagiaire === stagiaire && p.code !== 'GARDE'
    && !liste.some((a) => a.poste === p.code && a.personne_id));
  const [poste, setPoste] = useState(libres[0]?.code || '');
  const gardeLibre = poste === 'HCLM1' && !liste.some((a) => a.poste === 'GARDE' && a.personne_id);
  const [aussiGarde, setAussiGarde] = useState(true);
  const enVacances = d.jours_speciaux.some((j) => j.type === 'vacances' && j.personne_id === moi.id && j.date_debut <= date && date <= j.date_fin);
  const autreSite = liste.some((a) => a.personne_id === moi.id && SITE_DE[a.poste] && SITE_DE[a.poste] !== site);

  const choisies = mesCases.filter((a) => coches.includes(a.id));
  const touchHCLM = choisies.some((a) => SITE_DE[a.poste] === 'HCLM');
  const touchGarde = choisies.some((a) => a.poste === 'GARDE' || a.poste === 'HCLM1');

  const retirer = async () => {
    setOccupe(true); setErreur('');
    const { error } = await supabase.rpc('me_retirer', { ids: coches, raison_categorie: raison || null, note: note || null, agir_comme: agirComme || null });
    setOccupe(false);
    if (error) { setErreur(error.message); return; }
    await apres(); fermer();
  };
  const ajouter = async () => {
    setOccupe(true); setErreur('');
    const appels = [poste, ...(gardeLibre && aussiGarde ? ['GARDE'] : [])];
    for (const code of appels) {
      const { error } = await supabase.rpc('m_ajouter', { jour: date, poste_code: code, portion_: 'jour', agir_comme: agirComme || null });
      if (error) { setOccupe(false); setErreur(error.message); await apres(); return; }
    }
    setOccupe(false);
    await apres(); fermer();
  };

  return (
    <div className="voile" onClick={fermer}>
      <div className="feuille" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div style={{ display: 'flex', alignItems: 'start', gap: 8 }}>
          <div style={{ flex: 1 }}>
            <h3>{mode === 'retirer' ? 'Me retirer' : 'M\'ajouter'}{site ? ` · ${site === 'HCLM' ? 'HCLM' : 'MedSpe'}` : ''}</h3>
            <div className="petit">{formatLong(date)}{agirComme ? ` · au nom de ${moi.nom_affiche} (mode dev)` : ''}</div>
          </div>
          <button className="rond" onClick={fermer} aria-label="Fermer">✕</button>
        </div>

        {mode === 'retirer' ? (
          <>
            <label className="etiquette">Ce que tu retires</label>
            <div className="carte" style={{ padding: '6px 14px' }}>
              {mesCases.map((a) => (
                <label key={a.id} className="rangee" style={{ cursor: 'pointer' }}>
                  <input type="checkbox" checked={coches.includes(a.id)} onChange={(e) => setCoches(e.target.checked ? [...coches, a.id] : coches.filter((x) => x !== a.id))} />
                  <span style={{ flex: 1 }}>{libelle(a.poste)}{a.portion !== 'jour' ? ` (${a.portion.toUpperCase()})` : ''}</span>
                  <span className="petit">{SITE_DE[a.poste] === 'HCLM' ? 'HCLM' : 'MedSpe'}</span>
                </label>
              ))}
            </div>
            <label className="etiquette">Raison{touchHCLM ? ' (obligatoire pour HCLM)' : ' (facultatif)'}</label>
            <div className="choix">
              {RAISONS.map(([k, l]) => <button key={k} className={raison === k ? 'actif' : ''} onClick={() => setRaison(k)}>{l}</button>)}
            </div>
            <label className="etiquette">Note pour Dre Pennou (facultatif, privée)</label>
            <input className="champ" value={note} onChange={(e) => setNote(e.target.value)} placeholder="N'inscris pas de détails de santé" />
            {touchGarde && <div className="bandeau b-ambre" style={{ marginTop: 12 }}>La garde sera <b>découverte</b> ce jour-là. Dre Pennou sera avisée pour te remplacer ou accepter la découverture.</div>}
            {!touchGarde && choisies.length > 0 && <div className="bandeau b-bleu" style={{ marginTop: 12 }}>Le retrait s'applique tout de suite. Dre Pennou en sera avisée.</div>}
            {erreur && <div className="erreur">{erreur}</div>}
            <button className="bouton large danger" style={{ marginTop: 8 }} onClick={retirer} disabled={occupe || !choisies.length || (touchHCLM && !raison)}>
              {occupe ? 'Envoi…' : `Me retirer (${choisies.length})`}
            </button>
          </>
        ) : (
          <>
            {libres.length === 0 ? <p>Aucune case libre pour toi à ce site cette journée-là.</p> : (
              <>
                <label className="etiquette">Tâche libre</label>
                <div className="choix">
                  {libres.map((p) => <button key={p.code} className={poste === p.code ? 'actif' : ''} onClick={() => setPoste(p.code)}>{p.libelle}</button>)}
                </div>
                {gardeLibre && (
                  <label className="etiquette" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input type="checkbox" checked={aussiGarde} onChange={(e) => setAussiGarde(e.target.checked)} /> Je fais aussi la garde
                  </label>
                )}
                {enVacances && <div className="bandeau b-ambre" style={{ marginTop: 12 }}>Tu es inscrit(e) en vacances ce jour-là.</div>}
                {autreSite && <div className="bandeau b-rouge" style={{ marginTop: 12 }}>Tu es déjà à l'autre site ce jour-là.</div>}
                <div className="bandeau b-bleu" style={{ marginTop: 12 }}>L'ajout s'applique tout de suite. Dre Pennou en sera avisée.</div>
                {erreur && <div className="erreur">{erreur}</div>}
                <button className="bouton large" onClick={ajouter} disabled={occupe || !poste || autreSite}>{occupe ? 'Envoi…' : 'M\'ajouter'}</button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
