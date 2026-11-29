import React, { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import { supabase } from '../supabase.js';
import { analyserClasseur } from '../lib/importExcel.js';
import { verifier } from '../lib/regles.js';
import { formatCourt, MOIS } from '../lib/dates.js';
import { VERSION } from '../config.js';
import { LIB_RAISON } from './MesChangements.jsx';

const LIB_POSTE = { GARDE: 'Garde', HCLM1: 'HCLM1', HCLM2: 'HCLM2', MEDSPE1: 'MedSpe1', MEDSPE2: 'MedSpe2', STAG_HCLM: 'Stagiaire HCLM', STAG_MEDSPE: 'Stagiaire MedSpe' };
const SITE_DE = { GARDE: 'HCLM', HCLM1: 'HCLM', HCLM2: 'HCLM', STAG_HCLM: 'HCLM', MEDSPE1: 'MEDSPE', MEDSPE2: 'MEDSPE', STAG_MEDSPE: 'MEDSPE' };

function Avis({ d, recharger, allerJour }) {
  const [liste, setListe] = useState(null);
  const [tous, setTous] = useState(false);
  const [erreur, setErreur] = useState('');
  const [occupe, setOccupe] = useState('');
  const [choix, setChoix] = useState({});
  const nom = (id) => d.personnes.find((p) => p.id === id)?.nom_affiche || '?';
  const charger = async () => {
    const { data, error } = await supabase.rpc('admin_avis', { tous });
    if (error) setErreur(error.message); else setListe(data);
  };
  useEffect(() => { charger(); }, [tous]); // eslint-disable-line react-hooks/exhaustive-deps

  const candidats = (v) => d.personnes.filter((p) => {
    if (!p.actif || p.dev || p.type !== 'medecin' || p.id === v.personne_id) return false;
    if (d.jours_speciaux.some((j) => j.type === 'vacances' && j.personne_id === p.id && j.date_debut <= v.date && v.date <= j.date_fin)) return false;
    const jour = d.affectations.filter((a) => a.date === v.date && a.personne_id === p.id);
    return !jour.some((a) => SITE_DE[a.poste] && SITE_DE[a.poste] !== v.site) && !jour.some((a) => v.postes.includes(a.poste));
  });
  const nbRemplacements = (id) => (d.avis || []).filter((v) => v.statut === 'remplace' && v.remplacant_id === id).length;

  const decider = async (v, decision, remplacant = null) => {
    setOccupe(v.id + decision); setErreur('');
    const { error } = await supabase.rpc('admin_traiter_avis', { avis_id: v.id, decision, remplacant });
    setOccupe('');
    if (error) { setErreur(error.message); return; }
    await recharger(); await charger();
  };

  if (!liste) return <div className="carte">{erreur ? <div className="erreur">{erreur}</div> : 'Chargement…'}</div>;
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <span className="petit">{tous ? 'Tous les changements' : `${liste.length} à traiter`}</span>
        <button className="lien" onClick={() => setTous(!tous)}>{tous ? 'Seulement à traiter' : 'Voir l\'historique'}</button>
      </div>
      {erreur && <div className="erreur">{erreur}</div>}
      {liste.length === 0 && <div className="carte vide">Rien à traiter. Quand un médecin se retire ou s'ajoute, ça apparaît ici.</div>}
      {liste.map((v) => {
        const cands = v.type === 'retrait' && v.site === 'HCLM' ? candidats(v) : [];
        const fait = v.statut !== 'a_traiter';
        return (
          <div className="carte" key={v.id}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6, flexWrap: 'wrap' }}>
              {v.conflit === 'DECOUVERTURE' && !fait && <span className="badge b-rouge">Garde découverte</span>}
              <span className={`badge ${v.type === 'retrait' ? 'b-ambre' : 'b-vert'}`}>{v.type === 'retrait' ? 'Retrait' : 'Ajout'}</span>
              {fait && <span className="badge b-bleu">{({ remplace: 'Remplacé', decouverture_acceptee: 'Découverture acceptée', annule: 'Annulé', vu: 'Vu' })[v.statut]}</span>}
            </div>
            <div><b>{nom(v.personne_id)}</b> {v.type === 'retrait' ? 's\'est retiré(e) de' : 's\'est ajouté(e) à'} <b>{v.postes.map((c) => LIB_POSTE[c] || c).join(' + ')}</b></div>
            <button className="lien" onClick={() => allerJour(v.date)}>{formatCourt(v.date)} ›</button>
            {(v.raison_categorie || v.note) && <div className="petit">{v.raison_categorie ? LIB_RAISON[v.raison_categorie] : ''}{v.note ? ` · « ${v.note} »` : ''}</div>}
            {v.auteur_id && v.auteur_id !== v.personne_id && <div className="petit">Fait par {nom(v.auteur_id)}</div>}
            {fait && v.remplacant_id && <div className="petit">Remplacé par {nom(v.remplacant_id)}</div>}
            {!fait && v.type === 'retrait' && v.site === 'HCLM' && (
              <>
                <label className="etiquette">Remplacer par</label>
                {cands.length === 0 ? <p className="petit">Aucun médecin disponible (vacances ou autre site).</p> : (
                  <div className="choix">
                    {cands.map((p) => (
                      <button key={p.id} className={choix[v.id] === p.id ? 'actif' : ''} onClick={() => setChoix({ ...choix, [v.id]: p.id })}>
                        <span className="pastille" style={{ background: p.couleur }} />{p.nom_affiche}<span className="petit">· {nbRemplacements(p.id)} rempl.</span>
                      </button>
                    ))}
                  </div>
                )}
                <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
                  <button className="bouton" disabled={!choix[v.id] || !!occupe} onClick={() => decider(v, 'remplace', choix[v.id])}>Remplacer</button>
                  {v.conflit === 'DECOUVERTURE' && <button className="bouton danger" disabled={!!occupe} onClick={() => decider(v, 'decouverture_acceptee')}>Accepter la découverture</button>}
                  <button className="bouton secondaire" disabled={!!occupe} onClick={() => decider(v, 'annule')}>Annuler le retrait (remettre {nom(v.personne_id)})</button>
                </div>
              </>
            )}
            {!fait && !(v.type === 'retrait' && v.site === 'HCLM') && (
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button className="bouton" style={{ flex: 1 }} disabled={!!occupe} onClick={() => decider(v, 'vu')}>OK</button>
                <button className="bouton secondaire" style={{ flex: 1 }} disabled={!!occupe} onClick={() => decider(v, 'annule')}>Annuler {v.type === 'retrait' ? 'le retrait' : 'l\'ajout'}</button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Importer({ d, recharger }) {
  const [fichier, setFichier] = useState(null);
  const [res, setRes] = useState(null);
  const [erreur, setErreur] = useState('');
  const [debut, setDebut] = useState('');
  const [fin, setFin] = useState('');
  const [etat, setEtat] = useState('');
  const [voirTout, setVoirTout] = useState(false);

  const analyser = async (f) => {
    setErreur(''); setRes(null); setEtat('');
    try {
      const buf = await f.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const r = analyserClasseur(XLSX, wb, d.personnes);
      if (!r.periode_debut) throw new Error('Aucune donnée d\'horaire trouvée dans ce fichier.');
      const h = await crypto.subtle.digest('SHA-256', buf);
      r.empreinte = [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
      setFichier(f); setRes(r); setDebut(r.periode_debut); setFin(r.periode_fin);
    } catch (e) { setErreur(e.message || String(e)); }
  };

  const dansPeriode = (x) => x.date >= debut && x.date <= fin;
  const aff = res ? res.affectations.filter(dansPeriode) : [];
  const js = res ? res.jours_speciaux.filter((j) => j.date_debut >= debut && j.date_fin <= fin) : [];
  const alertes = res ? verifier({ affectations: aff, joursSpeciaux: js, personnes: d.personnes, debut, fin }) : [];
  const existantes = d.affectations.filter((a) => a.date >= debut && a.date <= fin).length;
  const conflits = alertes.filter((a) => a.gravite === 'conflit');

  const publier = async () => {
    setEtat('Publication en cours…'); setErreur('');
    const payload = {
      periode_debut: debut, periode_fin: fin, fichier_nom: fichier.name, empreinte: res.empreinte,
      resume: { cases: aff.length, jours_speciaux: js.length, alertes: alertes.length },
      affectations: aff.map(({ date, poste, personne_id, texte, portion, statut, note }) => ({ date, poste, personne_id, texte, portion, statut, note })),
      jours_speciaux: js.map(({ date_debut, date_fin, type, libelle, ferme_hclm, personne_id }) => ({ date_debut, date_fin, type, libelle, ferme_hclm, personne_id })),
    };
    const { data, error } = await supabase.rpc('publier_import', { payload });
    if (error) {
      setEtat('');
      setErreur(/function|introuvable|not find|does not exist/i.test(error.message)
        ? 'La publication n\'est pas encore activée sur le serveur (étape à confirmer dans Supabase). L\'aperçu ci-dessus fonctionne.'
        : error.message);
      return;
    }
    setEtat(`Publié : ${data.affectations} cases et ${data.jours_speciaux} jours spéciaux.`);
    await recharger();
  };

  return (
    <div className="carte">
      <h2>Importer l'Excel</h2>
      <p className="petit" style={{ marginTop: 0 }}>Choisis le fichier <b>.xlsm</b> de l'horaire. Il est lu sur ton appareil : seul le résultat est envoyé.</p>
      <input type="file" accept=".xlsm,.xlsx" className="champ" onChange={(e) => e.target.files[0] && analyser(e.target.files[0])} />
      {erreur && <div className="erreur">{erreur}</div>}
      {res && (
        <>
          <label className="etiquette">Période à publier</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input type="date" className="champ" value={debut} min={res.periode_debut} max={res.periode_fin} onChange={(e) => setDebut(e.target.value)} />
            <input type="date" className="champ" value={fin} min={res.periode_debut} max={res.periode_fin} onChange={(e) => setFin(e.target.value)} />
          </div>
          <div className="stats" style={{ marginTop: 12 }}>
            <div className="stat"><b>{aff.length}</b><span>cases lues</span></div>
            <div className="stat"><b>{js.length}</b><span>jours spéciaux</span></div>
            <div className="stat"><b style={{ color: conflits.length ? 'var(--rouge)' : undefined }}>{alertes.length}</b><span>alertes</span></div>
          </div>
          {res.inconnus.length > 0 && (
            <div className="bandeau b-rouge">
              Noms inconnus : {res.inconnus.map((i) => `« ${i.nom} »`).join(', ')}. Ajoute ces personnes dans l'onglet Personnes (ou ajoute le nom comme alias), puis choisis le fichier à nouveau.
            </div>
          )}
          {alertes.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              {(voirTout ? alertes : alertes.slice(0, 8)).map((a, i) => (
                <div key={i} className="alerte"><span className="d">{formatCourt(a.date)}</span>
                  <span><span className={`badge ${a.gravite === 'conflit' ? 'b-rouge' : 'b-ambre'}`}>{a.gravite}</span> {a.message}</span></div>
              ))}
              {alertes.length > 8 && <button className="lien" onClick={() => setVoirTout(!voirTout)}>{voirTout ? 'Voir moins' : `Voir les ${alertes.length} alertes`}</button>}
            </div>
          )}
          <div className="bandeau b-ambre">La publication remplace les {existantes} cases déjà publiées entre le {formatCourt(debut)} et le {formatCourt(fin)}</div>
          <button className="bouton large" onClick={publier} disabled={!!etat && etat.startsWith('Publication')}>Publier cette période</button>
          {etat && <p className="petit">{etat}</p>}
        </>
      )}
    </div>
  );
}

const URL_APP = 'https://fdupdev.github.io/horaire-dermato/';
function texteInvitation(p) {
  return `Bonjour,\n\nTu as maintenant accès à l'horaire de dermatologie (HCLM et MedSpe) sur ton téléphone :\n${URL_APP}\n\n`
    + `1. Ouvre le lien (Safari sur iPhone, Chrome sur Android).\n`
    + `2. Ajoute l'app à ton écran d'accueil (iPhone : Partager › « Sur l'écran d'accueil » ; Android : bouton « Installer »).\n`
    + `3. Ouvre l'app depuis l'écran d'accueil et connecte-toi avec ce courriel : ${p.courriel}. Tu recevras un code par courriel.\n\n`
    + `Tu pourras voir qui est où chaque jour, et te retirer ou t'ajouter à une journée.`;
}
function Inviter({ p }) {
  const sujet = 'Accès à l\'horaire dermato HCLM / MedSpe';
  const partager = async () => {
    try { await navigator.share({ title: sujet, text: texteInvitation(p) }); } catch { /* annulé */ }
  };
  return (
    <span style={{ display: 'inline-flex', gap: 10 }}>
      <a className="lien" href={`mailto:${p.courriel}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(texteInvitation(p))}`}>Inviter par courriel</a>
      {typeof navigator !== 'undefined' && navigator.share && <button className="lien" onClick={partager}>Texto…</button>}
    </span>
  );
}

function Personnes() {
  const [liste, setListe] = useState(null);
  const [erreur, setErreur] = useState('');
  const [edition, setEdition] = useState(null);
  const charger = async () => {
    const { data, error } = await supabase.rpc('admin_personnes');
    if (error) setErreur(error.message); else setListe(data);
  };
  useEffect(() => { charger(); }, []);
  const enregistrer = async () => {
    setErreur('');
    const p = { ...edition };
    if (typeof p.alias === 'string') p.alias = p.alias.split(',').map((x) => x.trim()).filter(Boolean);
    const { error } = await supabase.rpc('admin_enregistrer_personne', { p });
    if (error) { setErreur(error.message); return; }
    setEdition(null); charger();
  };
  if (!liste) return <div className="carte"><h2>Personnes</h2>{erreur ? <div className="erreur">{erreur}</div> : 'Chargement…'}</div>;
  return (
    <div className="carte">
      <h2>Personnes et accès</h2>
      <p className="petit" style={{ marginTop: 0 }}>Pour donner accès à quelqu'un : touche « Modifier », inscris son courriel et enregistre, puis touche « Inviter » : le message avec le lien et les consignes est déjà écrit.</p>
      <table className="tab"><tbody>
        {liste.map((p) => (
          <tr key={p.id}>
            <td><span className="pastille" style={{ background: p.couleur || '#8895a7', marginRight: 6 }} />{p.nom_affiche}{!p.actif && ' (inactif)'}<div className="petit">{p.courriel || 'pas de courriel'} · {p.role}</div></td>
            <td style={{ textAlign: 'right' }}>
              <button className="lien" onClick={() => setEdition({ ...p, alias: (p.alias || []).join(', ') })}>Modifier</button>
              {p.courriel && p.actif && !p.dev && <div><Inviter p={p} /></div>}
            </td>
          </tr>
        ))}
      </tbody></table>
      <button className="bouton secondaire large" style={{ marginTop: 12 }} onClick={() => setEdition({ nom_affiche: '', type: 'resident', role: 'stagiaire', courriel: '', alias: '' })}>Ajouter une personne</button>
      {edition && (
        <div style={{ marginTop: 12 }}>
          <label className="etiquette">Nom affiché</label>
          <input className="champ" value={edition.nom_affiche} onChange={(e) => setEdition({ ...edition, nom_affiche: e.target.value })} />
          <label className="etiquette">Courriel (pour l'accès)</label>
          <input className="champ" type="email" inputMode="email" value={edition.courriel || ''} onChange={(e) => setEdition({ ...edition, courriel: e.target.value })} />
          <div style={{ display: 'flex', gap: 8 }}>
            <div style={{ flex: 1 }}><label className="etiquette">Type</label>
              <select className="champ" value={edition.type} onChange={(e) => setEdition({ ...edition, type: e.target.value })}>
                <option value="medecin">Médecin</option><option value="resident">Résident</option><option value="externe">Externe</option><option value="lecteur">Lecteur</option>
              </select></div>
            <div style={{ flex: 1 }}><label className="etiquette">Rôle</label>
              <select className="champ" value={edition.role} onChange={(e) => setEdition({ ...edition, role: e.target.value })}>
                <option value="admin">Administratrice</option><option value="medecin">Médecin</option><option value="stagiaire">Stagiaire</option><option value="lecteur">Lecteur</option>
              </select></div>
          </div>
          {(edition.type === 'resident') && <><label className="etiquette">Niveau</label>
            <select className="champ" value={edition.niveau || ''} onChange={(e) => setEdition({ ...edition, niveau: e.target.value })}>
              <option value="">—</option>{['R1', 'R2', 'R3', 'R4', 'R5'].map((n) => <option key={n}>{n}</option>)}</select></>}
          <label className="etiquette">Autres façons d'écrire le nom dans l'Excel (séparées par des virgules)</label>
          <input className="champ" value={edition.alias} onChange={(e) => setEdition({ ...edition, alias: e.target.value })} />
          <label className="etiquette" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="checkbox" checked={edition.actif !== false} onChange={(e) => setEdition({ ...edition, actif: e.target.checked })} /> Actif (a accès à l'app)
          </label>
          {erreur && <div className="erreur">{erreur}</div>}
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button className="bouton secondaire" style={{ flex: 1 }} onClick={() => setEdition(null)}>Annuler</button>
            <button className="bouton" style={{ flex: 1 }} onClick={enregistrer} disabled={!edition.nom_affiche}>Enregistrer</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Admin({ d, recharger, allerJour }) {
  const [onglet, setOnglet] = useState('avis');
  const nbAvis = (d.avis || []).filter((v) => v.statut === 'a_traiter').length;
  const derniere = d.publications.at(-1);
  return (
    <div>
      <div className="entete"><h1>Administration</h1></div>
      <div className="segments">
        {[['avis', `Changements${nbAvis ? ` (${nbAvis})` : ''}`], ['personnes', 'Personnes'], ['import', 'Importer'], ['infos', 'Infos']].map(([k, l]) => (
          <button key={k} className={onglet === k ? 'actif' : ''} onClick={() => setOnglet(k)}>{l}</button>
        ))}
      </div>
      {onglet === 'avis' && <Avis d={d} recharger={recharger} allerJour={allerJour} />}
      {onglet === 'import' && <Importer d={d} recharger={recharger} />}
      {onglet === 'personnes' && <Personnes />}
      {onglet === 'infos' && (
        <div className="carte">
          <h2>Infos</h2>
          <p>Dernière publication : {derniere ? `${derniere.fichier_nom || ''}, du ${formatCourt(derniere.periode_debut)} au ${formatCourt(derniere.periode_fin)}` : 'aucune'}.</p>
          <p className="petit">Version {VERSION}. Données hébergées chez Supabase, région Canada (Central).</p>
          <p className="petit">Le journal des modifications est enregistré automatiquement ; son écran de consultation arrive avec les modifications (V2).</p>
        </div>
      )}
    </div>
  );
}
