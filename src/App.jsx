import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase.js';
import { chargerTout, lireCache, viderCache, indexer } from './donnees.js';
import { aujourdhui } from './lib/dates.js';
import Connexion from './screens/Connexion.jsx';
import PasAcces from './screens/PasAcces.jsx';
import Journee from './screens/Journee.jsx';
import Semaine from './screens/Semaine.jsx';
import Mois from './screens/Mois.jsx';
import MonHoraire from './screens/MonHoraire.jsx';
import Admin from './screens/Admin.jsx';
import Installer from './Installer.jsx';

const ONGLETS = [
  { k: 'jour', l: 'Journée', ic: '◉' },
  { k: 'semaine', l: 'Semaine', ic: '☰' },
  { k: 'mois', l: 'Mois', ic: '▦' },
  { k: 'moi', l: 'Mon horaire', ic: '★' },
];

export default function App() {
  const [session, setSession] = useState(undefined);
  const [profil, setProfil] = useState(undefined);
  const [d, setD] = useState(() => lireCache());
  const [hors, setHors] = useState(false);
  const [onglet, setOnglet] = useState('jour');
  const [date, setDate] = useState(aujourdhui());
  const [dateAjustee, setDateAjustee] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const chargerProfil = useCallback(async () => {
    const { data, error } = await supabase.rpc('mon_profil');
    if (error) { setProfil(d ? { hors_ligne: true } : null); setHors(true); return; }
    setProfil(data);
  }, [d]);

  const recharger = useCallback(async () => {
    try { const n = await chargerTout(); setD(n); setHors(false); } catch { setHors(true); }
  }, []);

  useEffect(() => {
    if (session === undefined) return;
    if (!session) { setProfil(undefined); return; }
    chargerProfil();
  }, [session]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (profil && !profil.hors_ligne) recharger();
  }, [profil, recharger]);

  useEffect(() => {
    const f = () => { if (document.visibilityState === 'visible' && profil) recharger(); };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, [profil, recharger]);

  const idx = useMemo(() => (d ? indexer(d) : null), [d]);

  // Si aujourd'hui est avant l'horaire publié, on ouvre sur la première journée publiée.
  useEffect(() => {
    if (!idx?.premiere || dateAjustee) return;
    if (aujourdhui() < idx.premiere) setDate(idx.premiere);
    setDateAjustee(true);
  }, [idx, dateAjustee]);

  if (session === undefined) return <div className="app centre petit" style={{ paddingTop: 80 }}>Chargement…</div>;
  if (!session) return <div className="app"><Connexion /></div>;
  if (profil === undefined) return <div className="app centre petit" style={{ paddingTop: 80 }}>Chargement…</div>;
  if (profil === null) return <div className="app"><PasAcces session={session} apresInit={chargerProfil} /></div>;
  if (!d || !idx) return <div className="app centre petit" style={{ paddingTop: 80 }}>Chargement de l'horaire…</div>;

  const estAdmin = profil.role === 'admin';
  const onglets = estAdmin ? [...ONGLETS, { k: 'admin', l: 'Admin', ic: '⚙' }] : ONGLETS;
  const allerJour = (j) => { setDate(j); setOnglet('jour'); window.scrollTo(0, 0); };

  return (
    <div className="app">
      <Installer />
      {hors && <div className="bandeau b-ambre">Hors ligne : affichage de la dernière version téléchargée ({new Date(d.charge_le).toLocaleString('fr-CA', { dateStyle: 'medium', timeStyle: 'short' })}).</div>}
      {onglet === 'jour' && <Journee d={d} idx={idx} date={date} setDate={setDate} />}
      {onglet === 'semaine' && <Semaine d={d} idx={idx} date={date} setDate={setDate} allerJour={allerJour} />}
      {onglet === 'mois' && <Mois d={d} idx={idx} date={date} setDate={setDate} allerJour={allerJour} />}
      {onglet === 'moi' && (
        <>
          <MonHoraire d={d} idx={idx} profil={profil} allerJour={allerJour} />
          <div className="carte">
            <h2>Mon compte</h2>
            <p style={{ marginTop: 0 }}>{profil.nom_affiche} · {session.user.email}</p>
            <button className="bouton secondaire large" onClick={async () => { viderCache(); await supabase.auth.signOut(); setD(null); }}>Me déconnecter</button>
          </div>
        </>
      )}
      {onglet === 'admin' && estAdmin && <Admin d={d} recharger={recharger} />}
      <nav className="nav"><div className="nav-interieur">
        {onglets.map((o) => (
          <button key={o.k} className={onglet === o.k ? 'actif' : ''} onClick={() => { setOnglet(o.k); window.scrollTo(0, 0); }}>
            <span className="ic" aria-hidden="true">{o.ic}</span>{o.l}
          </button>
        ))}
      </div></nav>
    </div>
  );
}
