import { pool } from '../src/config/db.js';

// Texte « 2026-10-05 09:30:00 » -> date JavaScript, et l'inverse
const lire = (s) => new Date(s.replace(' ', 'T'));
const p = (n) => String(n).padStart(2, '0');
const ecrire = (d) =>
  `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
const plus = (d, minutes) => new Date(d.getTime() + minutes * 60000);

async function main() {
  const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM historique_tickets');
  if (n > 0) throw new Error(`L'historique contient déjà ${n} lignes : import annulé.`);

  const [users] = await pool.query('SELECT id, nom FROM utilisateurs');
  const nom = Object.fromEntries(users.map((u) => [u.id, u.nom]));
  const [tickets] = await pool.query('SELECT id, statut, demandeur_id, technicien_id, cree_le, resolu_le FROM tickets');

  const lignes = [];
  const ajouter = (t, utilisateur, action, ancien, nouveau, date) =>
    lignes.push([t.id, utilisateur, action, ancien, nouveau, ecrire(date)]);

  for (const t of tickets) {
    const cree = lire(t.cree_le);
    const fin = t.resolu_le ? lire(t.resolu_le) : null;
    ajouter(t, t.demandeur_id, 'création', null, 'ouvert', cree);
    if (t.technicien_id) ajouter(t, t.technicien_id, 'assignation', 'personne', nom[t.technicien_id], plus(cree, 15));
    if (t.statut !== 'ouvert') {
      let debut = plus(cree, 20);
      if (fin && debut >= fin) debut = new Date((cree.getTime() + fin.getTime()) / 2);
      ajouter(t, t.technicien_id, 'changement de statut', 'ouvert', 'en cours', debut);
    }
    if (fin) ajouter(t, t.technicien_id, 'changement de statut', 'en cours', 'résolu', fin);
    if (t.statut === 'clôturé') {
      ajouter(t, t.demandeur_id ?? t.technicien_id, 'changement de statut', 'résolu', 'clôturé', plus(fin, 24 * 60));
    }
  }

  for (let i = 0; i < lignes.length; i += 500) {
    await pool.query(
      'INSERT INTO historique_tickets (ticket_id, utilisateur_id, action, ancienne_valeur, nouvelle_valeur, `date`) VALUES ?',
      [lignes.slice(i, i + 500)]
    );
  }
  console.log(`${lignes.length} lignes d'historique créées pour ${tickets.length} tickets.`);
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => pool.end());