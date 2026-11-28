import React, { useEffect, useState } from 'react';
const CLE = 'horaire-installer-masque';
export default function Installer() {
  const [evt, setEvt] = useState(null);
  const [masque, setMasque] = useState(() => { try { return localStorage.getItem(CLE) === '1'; } catch { return false; } });
  const autonome = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  useEffect(() => {
    const f = (e) => { e.preventDefault(); setEvt(e); };
    window.addEventListener('beforeinstallprompt', f);
    return () => window.removeEventListener('beforeinstallprompt', f);
  }, []);
  if (autonome || masque || (!ios && !evt)) return null;
  const fermer = () => { setMasque(true); try { localStorage.setItem(CLE, '1'); } catch { /* rien */ } };
  return (
    <div className="bandeau b-bleu" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
      <div style={{ flex: 1 }}>
        {ios ? <>Pour installer l'app : touche <b>Partager</b> <span aria-hidden="true">⬆︎</span> dans Safari, puis <b>« Sur l'écran d'accueil »</b>.</>
          : <>Installe l'app sur ton écran d'accueil pour l'ouvrir en un geste.</>}
      </div>
      {!ios && evt && <button className="bouton" onClick={async () => { evt.prompt(); await evt.userChoice; setEvt(null); }}>Installer</button>}
      <button className="lien" onClick={fermer} aria-label="Masquer">✕</button>
    </div>
  );
}
