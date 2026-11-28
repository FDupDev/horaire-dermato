import React, { useRef, useState } from 'react';
import Edition from './Edition.jsx';
import { ajouterJours, formatLong, jourISO, aujourdhui, majuscule } from '../lib/dates.js';
import { joursSpeciauxDu } from '../donnees.js';
import { SITES, TYPES_JOUR, ValeurCase, Nom } from '../commun.jsx';
import { hclmFerme } from '../lib/regles.js';

export default function Journee({ d, idx, date, setDate, peutModifier, recharger }) {
  const [cible, setCible] = useState(null);
  const toucher = useRef(null);
  const champDate = useRef(null);
  const dow = jourISO(date);
  const fds = dow >= 6;
  const liste = idx.parDate.get(date) || [];
  const speciaux = joursSpeciauxDu(d, date);
  const ferme = hclmFerme(date, d.jours_speciaux);
  const absents = speciaux.filter((j) => j.type === 'vacances' && j.personne_id);
  const postes = d.postes.filter((p) => p.actif && p.jours.includes(dow) && (p.visible || liste.some((a) => a.poste === p.code && a.personne_id)));
  const get = (code) => liste.find((a) => a.poste === code);
  const horsPeriode = idx.premiere && (date < idx.premiere || date > idx.derniere);

  const pas = (n) => setDate(ajouterJours(date, n));
  const debutToucher = (e) => { toucher.current = e.touches[0].clientX; };
  const finToucher = (e) => {
    if (toucher.current == null) return;
    const dx = e.changedTouches[0].clientX - toucher.current;
    if (Math.abs(dx) > 60) pas(dx < 0 ? 1 : -1);
    toucher.current = null;
  };

  return (
    <div onTouchStart={debutToucher} onTouchEnd={finToucher}>
      <div className="entete">
        <button className="rond" onClick={() => pas(-1)} aria-label="Jour précédent">‹</button>
        <button className="titre-bouton" onClick={() => champDate.current?.showPicker?.() ?? champDate.current?.click()}>
          {majuscule(formatLong(date))}
        </button>
        <button className="rond" onClick={() => pas(1)} aria-label="Jour suivant">›</button>
      </div>
      <input ref={champDate} type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)}
        style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', width: 1, height: 1 }} aria-label="Choisir une date" />
      {date !== aujourdhui() && (
        <div className="centre" style={{ marginTop: -6, marginBottom: 10 }}>
          <button className="lien" onClick={() => setDate(aujourdhui())}>Revenir à aujourd'hui</button>
        </div>
      )}

      {speciaux.length > 0 && (
        <div className="puces">
          {speciaux.map((j) => <span key={j.id} className={`puce ${TYPES_JOUR[j.type]?.classe}`}>{j.libelle}</span>)}
        </div>
      )}

      {horsPeriode && <div className="bandeau b-ambre">Aucun horaire publié pour cette date. L'horaire publié va du {formatLong(idx.premiere)} au {formatLong(idx.derniere)}.</div>}

      {fds ? (
        <div className="carte"><h2>Fin de semaine</h2><div className="vide">Pas de garde de fin de semaine pour l'instant.</div></div>
      ) : SITES.map((s) => {
        const ps = postes.filter((p) => p.site === s.code);
        const g = get('GARDE'), h = get('HCLM1');
        const fusion = s.code === 'HCLM' && g && h && g.personne_id && g.personne_id === h.personne_id && g.statut === h.statut && g.portion === h.portion;
        return (
          <div className="carte" key={s.code}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
              <h2 style={{ margin: 0 }}>{s.nom}{s.code === 'HCLM' && ferme ? ' · fermé' : ''}</h2>
              {peutModifier && <button className="ajouter" onClick={() => setCible({ poste: null, a: null, site: s.code })}>+ Ajouter</button>}
            </div>
            {ps.map((p) => {
              if (fusion && p.code === 'HCLM1') return null;
              const a = get(p.code);
              if (p.pour_stagiaire && !a) return null;
              const libelle = fusion && p.code === 'GARDE' ? 'Garde + HCLM1' : p.libelle;
              return (
                <div className={`rangee${peutModifier ? ' modifiable' : ''}`} key={p.code}
                  role={peutModifier ? 'button' : undefined} tabIndex={peutModifier ? 0 : undefined}
                  onClick={peutModifier ? () => setCible({ poste: fusion && p.code === 'GARDE' ? 'HCLM1' : p.code, a: fusion && p.code === 'GARDE' ? h : a, site: s.code }) : undefined}>
                  <div className="poste">{libelle}</div>
                  <div className="valeur">
                    <ValeurCase a={a} poste={p} personnes={idx.personnes} obligatoireOuvert={p.obligatoire && !ferme && !horsPeriode} />
                  </div>
                  {peutModifier && <span className="crayon" aria-hidden="true">✎</span>}
                </div>
              );
            })}
            {s.code === 'HCLM' && !fusion && g?.personne_id && h?.personne_id && g.personne_id !== h.personne_id && (
              <div className="note" style={{ marginTop: 6 }}>Attention : la garde et HCLM1 ne sont pas la même personne ce jour-là.</div>
            )}
            {s.code === 'MEDSPE' && <div className="note" style={{ marginTop: 6 }}>La clinique est ouverte avec d'autres médecins ; on n'indique que le groupe HCLM.</div>}
          </div>
        );
      })}

      {peutModifier && !fds && <p className="petit centre">Touche une ligne pour retirer ou remplacer quelqu'un, ou « + Ajouter » pour placer une personne.</p>}
      {cible && <Edition d={d} idx={idx} date={date} cible={cible} fermer={() => setCible(null)} apresEnregistrement={recharger} />}

      {absents.length > 0 && (
        <div className="carte">
          <h2>Absents</h2>
          {absents.map((j) => (
            <div className="rangee" key={j.id}>
              <div className="valeur"><Nom p={idx.personnes.get(j.personne_id)} /></div>
              <span className="badge b-vert">Vacances</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
