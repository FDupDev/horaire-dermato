import React, { useMemo, useState } from 'react';
import { supabase } from '../supabase.js';
import { formatLong, jourISO } from '../lib/dates.js';
import { verifier } from '../lib/regles.js';

/**
 * Feuille de modification d'une case (administration).
 * cible = { poste: code | null, a: affectation | null, site: 'HCLM' | 'MEDSPE' }
 */
export default function Edition({ d, idx, date, cible, fermer, apresEnregistrement }) {
  const dow = jourISO(date);
  const liste = idx.parDate.get(date) || [];
  const postesDuSite = d.postes.filter((p) => p.actif && p.jours.includes(dow) && p.site === cible.site);
  const [posteCode, setPosteCode] = useState(cible.poste || postesDuSite.find((p) => !liste.some((a) => a.poste === p.code && a.personne_id))?.code || postesDuSite[0]?.code);
  const poste = d.postes.find((p) => p.code === posteCode);
  const existante = cible.a && cible.a.poste === posteCode ? cible.a : liste.find((a) => a.poste === posteCode) || null;

  const choixInitial = () => {
    if (!existante) return '';
    if (existante.personne_id) return existante.personne_id;
    if (existante.statut === 'aucun') return '__x';
    if (existante.statut === 'a_confirmer') return '__q';
    return '';
  };
  const [choix, setChoix] = useState(choixInitial);
  const [portion, setPortion] = useState(existante?.portion || 'jour');
  const [aConfirmer, setAConfirmer] = useState(existante?.statut === 'a_confirmer' && !!existante?.personne_id);
  const [note, setNote] = useState(existante?.note || '');
  const [raison, setRaison] = useState('');
  const lie = posteCode === 'HCLM1' ? 'GARDE' : posteCode === 'GARDE' ? 'HCLM1' : null;
  const aLie = lie ? liste.find((a) => a.poste === lie) : null;
  const [aussiLie, setAussiLie] = useState(() => !!lie && (!aLie?.personne_id || aLie.personne_id === existante?.personne_id));
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState('');

  const candidats = d.personnes.filter((p) => p.actif && !p.dev && (poste?.pour_stagiaire ? ['resident', 'externe'].includes(p.type) : p.type === 'medecin'));

  // Valeurs à enregistrer pour une case donnée
  const valeur = (code, base) => {
    const v = { poste: code, date, portion };
    if (base?.id) v.id = base.id;
    if (choix === '__x') Object.assign(v, { personne_id: null, statut: 'aucun' });
    else if (choix === '__q') Object.assign(v, { personne_id: null, statut: 'a_confirmer' });
    else if (!choix) Object.assign(v, { personne_id: null, statut: 'confirme' });
    else Object.assign(v, { personne_id: choix, statut: aConfirmer ? 'a_confirmer' : 'confirme' });
    if (code === posteCode) v.note = note;
    return v;
  };
  const cases = [valeur(posteCode, existante), ...(lie && aussiLie ? [valeur(lie, aLie)] : [])];

  // Vérification de la journée telle qu'elle serait après la modification
  const alertes = useMemo(() => {
    const apres = liste.filter((a) => !cases.some((c) => (c.id && c.id === a.id) || (!c.id && c.poste === a.poste && c.portion === a.portion)));
    for (const c of cases) apres.push({ ...c, texte: null });
    return verifier({ affectations: apres, joursSpeciaux: d.jours_speciaux, personnes: d.personnes, debut: date, fin: date })
      .filter((x) => x.code !== 'A_CONFIRMER');
  }, [JSON.stringify(cases)]); // eslint-disable-line react-hooks/exhaustive-deps

  const enregistrer = async (casesAEnvoyer = cases) => {
    setOccupe(true); setErreur('');
    const { error } = await supabase.rpc('admin_modifier_cases', { cases: casesAEnvoyer, raison: raison || null });
    setOccupe(false);
    if (error) { setErreur(error.message); return; }
    await apresEnregistrement();
    fermer();
  };
  const retirer = () => {
    const c = [{ ...valeur(posteCode, existante), personne_id: null, statut: 'confirme' }];
    if (lie && aussiLie && aLie) c.push({ ...valeur(lie, aLie), personne_id: null, statut: 'confirme' });
    enregistrer(c);
  };
  const nomActuel = existante?.personne_id ? idx.personnes.get(existante.personne_id)?.nom_affiche : null;
  const conflits = alertes.filter((a) => a.gravite === 'conflit');

  return (
    <div className="voile" onClick={fermer}>
      <div className="feuille" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div style={{ display: 'flex', alignItems: 'start', gap: 8 }}>
          <div style={{ flex: 1 }}>
            <h3>{cible.poste ? 'Modifier' : 'Ajouter'} · {cible.site === 'HCLM' ? 'HCLM' : 'MedSpe'}</h3>
            <div className="petit">{formatLong(date)}</div>
          </div>
          <button className="rond" onClick={fermer} aria-label="Fermer">✕</button>
        </div>

        <label className="etiquette">Tâche</label>
        <div className="choix">
          {postesDuSite.map((p) => (
            <button key={p.code} className={posteCode === p.code ? 'actif' : ''} onClick={() => {
              setPosteCode(p.code);
              const ex = liste.find((a) => a.poste === p.code);
              setChoix(ex?.personne_id || (ex?.statut === 'aucun' ? '__x' : ''));
              setPortion(ex?.portion || 'jour'); setNote(ex?.note || '');
            }}>{p.libelle}</button>
          ))}
        </div>

        {nomActuel && (
          <div className="carte" style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ flex: 1 }}><div className="petit">Actuellement</div><b>{nomActuel}</b></div>
            <button className="bouton danger" onClick={retirer} disabled={occupe}>Retirer</button>
          </div>
        )}

        <label className="etiquette">{nomActuel ? 'Remplacer par' : 'Personne'}</label>
        <div className="choix">
          {candidats.map((p) => (
            <button key={p.id} className={choix === p.id ? 'actif' : ''} onClick={() => setChoix(p.id)}>
              <span className="pastille" style={{ background: p.couleur || '#8895a7' }} />{p.nom_affiche}{p.niveau ? ` (${p.niveau})` : ''}
            </button>
          ))}
          <button className={choix === '' ? 'actif' : ''} onClick={() => setChoix('')}>Personne (vide)</button>
          <button className={choix === '__q' ? 'actif' : ''} onClick={() => setChoix('__q')}>À décider (?)</button>
          <button className={choix === '__x' ? 'actif' : ''} onClick={() => setChoix('__x')}>{cible.site === 'HCLM' ? 'Fermé (x)' : 'Personne du groupe (x)'}</button>
        </div>
        {poste?.pour_stagiaire && candidats.length === 0 && <p className="petit">Aucun stagiaire inscrit : ajoute-le d'abord dans Admin › Personnes.</p>}

        {choix && !choix.startsWith('__') && (
          <>
            <label className="etiquette">Durée</label>
            <div className="segments" style={{ marginBottom: 0 }}>
              {[['jour', 'Journée'], ['am', 'AM'], ['pm', 'PM']].map(([k, l]) => <button key={k} className={portion === k ? 'actif' : ''} onClick={() => setPortion(k)}>{l}</button>)}
            </div>
            <label className="etiquette" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="checkbox" checked={aConfirmer} onChange={(e) => setAConfirmer(e.target.checked)} /> À confirmer
            </label>
          </>
        )}
        {lie && (
          <label className="etiquette" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="checkbox" checked={aussiLie} onChange={(e) => setAussiLie(e.target.checked)} />
            Appliquer aussi à {lie === 'GARDE' ? 'la garde' : 'HCLM1'} (la personne en HCLM1 fait la garde)
          </label>
        )}

        <label className="etiquette">Note sur la case (facultatif, visible par tous)</label>
        <input className="champ" value={note} onChange={(e) => setNote(e.target.value)} placeholder="ex. accueil du stagiaire" />
        <label className="etiquette">Raison du changement (facultatif, pour le journal)</label>
        <input className="champ" value={raison} onChange={(e) => setRaison(e.target.value)} placeholder="ex. vacances, échange" />

        {alertes.length > 0 && (
          <div className="carte" style={{ marginTop: 12 }}>
            <h2>À vérifier</h2>
            {alertes.map((a, i) => <div key={i} className="alerte"><span className={`badge ${a.gravite === 'conflit' ? 'b-rouge' : 'b-ambre'}`}>{a.gravite}</span> {a.message}</div>)}
          </div>
        )}
        {erreur && <div className="erreur">{erreur}</div>}
        <button className="bouton large" style={{ marginTop: 12 }} onClick={() => enregistrer()} disabled={occupe}>
          {occupe ? 'Enregistrement…' : conflits.length ? 'Enregistrer quand même' : 'Enregistrer'}
        </button>
        <p className="petit centre">Chaque changement est conservé dans le journal des modifications.</p>
      </div>
    </div>
  );
}
