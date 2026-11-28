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
    const saisie = code.trim();
    let res;
    if (/^https?:\/\//i.test(saisie) || saisie.includes('token=')) {
      // Lien copié depuis le courriel : on en extrait le jeton (utile dans l'app installée sur iPhone)
      try {
        const u = new URL(saisie);
        const jeton = u.searchParams.get('token') || u.searchParams.get('token_hash');
        const type = u.searchParams.get('type') || 'magiclink';
        if (!jeton) throw new Error('lien');
        res = await supabase.auth.verifyOtp({ token_hash: jeton, type });
      } catch { res = { error: new Error('lien') }; }
    } else {
      res = await supabase.auth.verifyOtp({ email: courriel.trim(), token: saisie, type: 'email' });
    }
    setOccupe(false);
    if (res.error) setErreur('Lien ou code invalide ou expiré. Demande un nouveau courriel.');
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
          <button className="bouton large" style={{ marginTop: 12 }} disabled={occupe}>Recevoir un lien de connexion</button>
          {erreur && <div className="erreur">{erreur}</div>}
          <p className="petit" style={{ marginBottom: 0 }}>Pas de mot de passe : tu reçois un lien de connexion par courriel. Seules les personnes inscrites par l'administratrice ont accès à l'horaire.</p>
        </form>
      ) : (
        <form className="carte" onSubmit={verifier}>
          <p style={{ marginTop: 0 }}>Un courriel a été envoyé à <b>{courriel}</b>.</p>
          <p className="petit" style={{ marginTop: 0 }}><b>Le plus simple :</b> touche le lien dans le courriel (il peut être en anglais : « Log In » ou « Confirm email address »). L'horaire s'ouvre, déjà connecté.</p>
          <p className="petit"><b>App installée sur iPhone :</b> fais un appui long sur ce lien, choisis « Copier », puis colle-le ici.</p>
          <label className="etiquette" htmlFor="k">Lien copié (ou code reçu)</label>
          <input id="k" className="champ" autoComplete="one-time-code" autoCapitalize="off" autoCorrect="off" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} placeholder="https://… ou 123456" />
          <button className="bouton large" style={{ marginTop: 12 }} disabled={occupe || code.trim().length < 6}>Me connecter</button>
          {erreur && <div className="erreur">{erreur}</div>}
          <button type="button" className="lien" onClick={() => { setEtape('courriel'); setCode(''); }}>Changer de courriel ou renvoyer le courriel</button>
        </form>
      )}
    </div>
  );
}
