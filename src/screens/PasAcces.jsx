import React, { useEffect, useState } from 'react';
import { supabase } from '../supabase.js';

export default function PasAcces({ session, apresInit }) {
  const [adminExiste, setAdminExiste] = useState(null);
  const [code, setCode] = useState('');
  const [nom, setNom] = useState('');
  const [erreur, setErreur] = useState('');
  useEffect(() => { supabase.rpc('admin_existe').then(({ data }) => setAdminExiste(!!data)); }, []);
  const reclamer = async (e) => {
    e.preventDefault(); setErreur('');
    const { data, error } = await supabase.rpc('reclamer_admin', { code: code.trim(), nom });
    if (error) setErreur(error.message); else if (data?.erreur) setErreur(data.erreur); else apresInit();
  };
  return (
    <div style={{ paddingTop: 40 }}>
      <div className="carte">
        <h2>Accès en attente</h2>
        <p>Tu es connecté avec <b>{session.user.email}</b>, mais cette adresse n'est pas encore inscrite à l'horaire.</p>
        <p className="petit">Demande à l'administratrice (Dre Pennou) d'ajouter ce courriel dans l'app.</p>
        <button className="bouton secondaire large" onClick={() => supabase.auth.signOut()}>Me déconnecter</button>
      </div>
      {adminExiste === false && (
        <form className="carte" onSubmit={reclamer}>
          <h2>Première installation</h2>
          <p className="petit" style={{ marginTop: 0 }}>Aucun administrateur n'est encore défini. Si tu as le code d'initialisation, entre-le pour devenir administrateur.</p>
          <label className="etiquette">Ton nom</label>
          <input className="champ" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="ex. Francis" />
          <label className="etiquette">Code d'initialisation</label>
          <input className="champ" inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="bouton large" style={{ marginTop: 12 }} disabled={!code}>Devenir administrateur</button>
          {erreur && <div className="erreur">{erreur}</div>}
        </form>
      )}
    </div>
  );
}
