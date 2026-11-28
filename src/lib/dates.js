// Petites fonctions de dates, toujours en dates « calendrier » (AAAA-MM-JJ), sans fuseau horaire.
export const MOIS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
export const JOURS = ['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];

export function serialVersISO(n) {
  const ms = Math.round((n - 25569) * 86400000);
  return new Date(ms).toISOString().slice(0, 10);
}
export function versDate(iso) { const [a, m, j] = iso.split('-').map(Number); return new Date(Date.UTC(a, m - 1, j)); }
export function versISO(d) { return d.toISOString().slice(0, 10); }
export function ajouterJours(iso, n) { const d = versDate(iso); d.setUTCDate(d.getUTCDate() + n); return versISO(d); }
/** 1 = lundi … 7 = dimanche */
export function jourISO(iso) { const j = versDate(iso).getUTCDay(); return j === 0 ? 7 : j; }
export function aujourdhui() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function lundiDe(iso) { return ajouterJours(iso, 1 - jourISO(iso)); }
export function formatLong(iso) {
  const d = versDate(iso);
  return `${JOURS[d.getUTCDay()]} ${d.getUTCDate()}${d.getUTCDate() === 1 ? 'er' : ''} ${MOIS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
export function formatCourt(iso) {
  const d = versDate(iso);
  return `${JOURS[d.getUTCDay()].slice(0, 3)}. ${d.getUTCDate()} ${MOIS[d.getUTCMonth()].slice(0, 4)}.`;
}
export const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export function moisDe(iso) { return iso.slice(0, 7); }
