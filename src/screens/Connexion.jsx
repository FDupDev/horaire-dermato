import React, { useState } from 'react';
import { supabase } from '../supabase.js';

export default function Connexion() {
  const [courriel, setCourriel] = useState('');
  const [code, setCode] = useState('');
  const [etape, setEtape] = useState('courriel');
  const [erreur, setErreur] = useState('');
  const [occupe, setOccupe] = useState(false);

  const envoyer = async (e) => {
    e.preventDefault(); setErreur(''); setOccupe(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: courriel.trim(),
      options: { shouldCreateUser: true, emailRedirectTo: window.location.origin + import.meta.env.BASE_URL },
    });
    setOccupe(false);
    if (error) setErreur(/rate|limit/i.test(error.message) ? 'Trop de demandes de code. Réessaie dans quelques minutes.' : error.message);
    else setEtape('code');
  };
  const verifier = async (e) => {
    e.preventDefault(); setErreur(''); setOccupe(true);
    const { error } = await supabase.auth.verifyOtp({ email: courriel.trim(), token: code.trim(), type: 'email' });
    setOccupe(false);
    if (error) setErreur('Code invalide ou expiré. Demande un nouveau code.');
  };

  return (
    <div style={{ paddingTop: 40 }}>
      <div className="centre" style={{ marginBottom: 24 }}>
        <img src={import.meta.env.BASE_URL + 'icon-192.png'} alt="" width="72" height="72" style={{ borderRadius: 18 }} />
        <h1 style={{ fontSize: 24, margin: '12px 0 4px' }}>Horaire dermato</h1>
        <div className="petit">HCLM et MedSpe</div>
      </div>
      {etape === 'courriel' ? (
        <form className="carte" onSubmit={envoyer}>
          <label className="etiquette" htmlFor="c" style={{ marginTop: 0 }}>Ton courriel</label>
          <input id="c" className="champ" type="email" inputMode="email" autoComplete="email" required value={courriel} onChange={(e) => setCourriel(e.target.value)} />
          <button className="bouton large" style={{ marginTop: 12 }} disabled={occupe}>Recevoir un code de connexion</button>
          {erreur && <div className="erreur">{erreur}</div>}
          <p className="petit" style={{ marginBottom: 0 }}>Pas de mot de passe : tu reçois un code par courriel. Seules les personnes inscrites par l'administratrice ont accès à l'horaire.</p>
        </form>
      ) : (
        <form className="carte" onSubmit={verifier}>
          <p style={{ marginTop: 0 }}>Un courriel a été envoyé à <b>{courriel}</b>.</p>
          <label className="etiquette" htmlFor="k">Code reçu</label>
          <input id="k" className="champ" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={10} value={code} onChange={(e) => setCode(e.target.value)}
            style={{ fontSize: 24, letterSpacing: 6, textAlign: 'center' }} />
          <button className="bouton large" style={{ marginTop: 12 }} disabled={occupe || code.trim().length < 6}>Me connecter</button>
          {erreur && <div className="erreur">{erreur}</div>}
          <p className="petit">Si le courriel contient plutôt un bouton ou un lien, touche-le : il ouvre l'app déjà connectée (dans le navigateur).</p>
          <button type="button" className="lien" onClick={() => { setEtape('courriel'); setCode(''); }}>Changer de courriel ou renvoyer un code</button>
        </form>
      )}
    </div>
  );
}
