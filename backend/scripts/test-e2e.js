import { pool } from '../src/config/db.js';

const API = `http://127.0.0.1:${process.env.PORT || 3000}/api`;
const MDP = process.env.SEED_PASSWORD;
let reussis = 0;
let echecs = 0;

async function appel(methode, chemin, jeton, corps) {
  const reponse = await fetch(API + chemin, {
    method: methode,
    headers: { 'Content-Type': 'application/json', ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}) },
    body: corps ? JSON.stringify(corps) : undefined,
  });
  return { code: reponse.status, donnees: await reponse.json().catch(() => null) };
}
function verifier(description, condition) {
  if (condition) { reussis++; console.log('  OK     ' + description); }
  else { echecs++; console.log('  ECHEC  ' + description); }
}
async function connecter(nom) {
  const r = await appel('POST', '/auth/login', null, { email: `${nom}@clinique-saint-louis.fr`, mot_de_passe: MDP });
  if (!r.donnees?.token) throw new Error(`Connexion impossible pour ${nom}`);
  return r.donnees.token;
}
const compteurs = async (jeton) => (await appel('GET', '/dashboard?periode=tout', jeton)).donnees.compteurs;

async function main() {
  const claire = await connecter('claire.martin');
  const hery = await connecter('hery.rakoto');
  const marie = await connecter('marie.durand');
  const jetons = { claire, hery, marie };

  // ---------- Les droits de chaque rôle ----------
  console.log('Droits de chaque rôle');
  const DROITS = [
    ['Tableau de bord', 'GET', '/dashboard', { claire: 200, hery: 403, marie: 403 }],
    ['Utilisateurs', 'GET', '/utilisateurs', { claire: 200, hery: 403, marie: 403 }],
    ['Fournisseurs', 'GET', '/fournisseurs', { claire: 200, hery: 403, marie: 403 }],
    ['Produits', 'GET', '/produits', { claire: 200, hery: 200, marie: 403 }],
    ['Historique du stock', 'GET', '/mouvements', { claire: 200, hery: 403, marie: 403 }],
    ['Lots', 'GET', '/mouvements/lots', { claire: 200, hery: 200, marie: 403 }],
    ['Créer un ticket', 'POST', '/tickets', { marie: 400, hery: 403, claire: 403 }],
    ['Entrée de stock', 'POST', '/mouvements/entree', { claire: 400, hery: 403, marie: 403 }],
    ['Sortie de stock', 'POST', '/mouvements/sortie', { claire: 400, hery: 400, marie: 403 }],
    ['Correction de stock', 'POST', '/mouvements/correction', { claire: 400, hery: 403, marie: 403 }],
    ['Modifier un ticket', 'PUT', '/tickets/1', { hery: 403, marie: 403 }],
    ['Compteurs des tickets', 'GET', '/tickets/resume', { claire: 200, hery: 200, marie: 200 }],
    ['Liste des services', 'GET', '/references/services', { marie: 200 }],
  ];
  for (const [nom, methode, chemin, attendus] of DROITS) {
    for (const [qui, attendu] of Object.entries(attendus)) {
      const r = await appel(methode, chemin, jetons[qui]);
      verifier(`${nom} par ${qui} : ${attendu}`, r.code === attendu);
    }
  }
  verifier('Sans connexion : refusé (401)', (await appel('GET', '/tickets')).code === 401);

  // ---------- Scénario 1 : un ticket urgent, de sa création à sa clôture ----------
  console.log('\nScénario 1 : un ticket urgent, de sa création à sa clôture');
  const avant = await compteurs(claire);
  let r = await appel('POST', '/tickets', marie, { titre: '[E2E] Imprimante du service bloquée', description: "L'imprimante du service est bloquée.", urgence: 'urgente' });
  verifier('Marie crée un ticket urgent (statut ouvert)', r.code === 201 && r.donnees.statut === 'ouvert' && r.donnees.urgence === 'urgente');
  const id = r.donnees?.id;
  let apres = await compteurs(claire);
  verifier('Le tableau de bord de Claire compte un ticket ouvert de plus', apres.ouverts === avant.ouverts + 1);
  r = await appel('GET', '/tickets?file=1&tri=urgence&limite=100', hery);
  verifier('Le ticket apparaît dans la file non assignée de Hery', !!r.donnees?.tickets.some((t) => t.id === id));
  r = await appel('PUT', `/tickets/${id}/assigner`, hery, {});
  verifier('Hery prend le ticket en charge', r.code === 200 && r.donnees.technicien === 'Hery Rakoto');
  r = await appel('PUT', `/tickets/${id}/statut`, hery, { statut: 'en cours' });
  verifier('Hery le passe en cours', r.code === 200 && r.donnees.statut === 'en cours');
  r = await appel('PUT', `/tickets/${id}/statut`, hery, { statut: 'résolu' });
  verifier('Résoudre sans solution est refusé', r.code === 400);
  r = await appel('PUT', `/tickets/${id}/statut`, hery, { statut: 'résolu', solution: "Câble réseau de l'imprimante rebranché." });
  verifier('Hery résout le ticket avec une solution', r.code === 200 && r.donnees.statut === 'résolu' && !!r.donnees.resolu_le);
  const c1 = await appel('POST', `/tickets/${id}/commentaires`, marie, { texte: 'Merci, ça fonctionne.' });
  const c2 = await appel('POST', `/tickets/${id}/commentaires`, hery, { texte: 'Note : prévoir un câble de rechange.', interne: true });
  verifier('Marie commente et Hery ajoute une note interne', c1.code === 201 && c2.code === 201);
  const vueMarie = (await appel('GET', `/tickets/${id}/commentaires`, marie)).donnees;
  const vueClaire = (await appel('GET', `/tickets/${id}/commentaires`, claire)).donnees;
  verifier('Marie ne voit pas la note interne, Claire voit les deux', vueMarie.length === 1 && vueClaire.length === 2);
  r = await appel('PUT', `/tickets/${id}/statut`, marie, { statut: 'clôturé' });
  verifier('Marie confirme la résolution : le ticket est clôturé', r.code === 200 && r.donnees.statut === 'clôturé');
  const histo = (await appel('GET', `/tickets/${id}/historique`, claire)).donnees.map((h) => h.action);
  verifier("L'historique est complet (création, assignation, 3 changements de statut)",
    JSON.stringify(histo) === JSON.stringify(['création', 'assignation', 'changement de statut', 'changement de statut', 'changement de statut']));
  apres = await compteurs(claire);
  verifier('Le tableau de bord est revenu au départ, avec un ticket résolu de plus', apres.ouverts === avant.ouverts && apres.resolus_periode === avant.resolus_periode + 1);

  // ---------- Scénario 2 : le stock passe sous le seuil ----------
  console.log('\nScénario 2 : le stock passe sous le seuil');
  const avantStock = await compteurs(claire);
  r = await appel('POST', '/produits', claire, { nom: '[E2E] Gants', unite: 'boîte', seuil_alerte: 5 });
  const pid = r.donnees?.id;
  r = await appel('POST', '/mouvements/entree', claire, { produit_id: pid, quantite: 8, date_peremption: '2028-01-01' });
  verifier('Entrée de 8 boîtes : stock 8, au-dessus du seuil (5)', r.code === 201 && r.donnees.stock === 8 && r.donnees.sous_seuil === false);
  r = await appel('POST', '/mouvements/sortie', claire, { produit_id: pid, quantite: 3, motif: 'Test' });
  const ticketAuto = r.donnees?.ticket_reappro;
  verifier('Sortie de 3 : le stock atteint le seuil et un ticket de réapprovisionnement est créé', r.code === 201 && r.donnees.stock === 5 && !!ticketAuto);
  apres = await compteurs(claire);
  verifier('Le tableau de bord compte un produit sous le seuil de plus', apres.produits_sous_seuil === avantStock.produits_sous_seuil + 1);
  r = await appel('POST', '/mouvements/sortie', claire, { produit_id: pid, quantite: 1 });
  verifier('Une nouvelle sortie ne crée pas un deuxième ticket', r.code === 201 && r.donnees.ticket_reappro === null);
  r = await appel('GET', '/tickets?file=1&limite=100', hery);
  const tAuto = r.donnees?.tickets.find((t) => t.id === ticketAuto);
  verifier('Le ticket automatique est dans la file des techniciens, sans demandeur', tAuto?.titre === 'Réapprovisionner : [E2E] Gants' && tAuto?.demandeur === null);
  await appel('PUT', `/tickets/${ticketAuto}/assigner`, hery, {});
  await appel('PUT', `/tickets/${ticketAuto}/statut`, hery, { statut: 'en cours' });
  r = await appel('PUT', `/tickets/${ticketAuto}/statut`, hery, { statut: 'résolu', solution: 'Commande passée auprès du fournisseur.' });
  verifier('Hery résout le ticket : la commande est passée', r.code === 200 && r.donnees.statut === 'résolu');
  r = await appel('POST', '/mouvements/sortie', claire, { produit_id: pid, quantite: 1 });
  verifier('Le stock est toujours bas : un nouveau ticket est créé', r.code === 201 && !!r.donnees.ticket_reappro && r.donnees.ticket_reappro !== ticketAuto);

  // ---------- Nettoyage : on supprime tout ce que le test a créé ----------
  await pool.query("DELETE FROM mouvements_stock WHERE produit_id IN (SELECT id FROM produits WHERE nom LIKE '[E2E]%')");
  await pool.query("DELETE FROM lots WHERE produit_id IN (SELECT id FROM produits WHERE nom LIKE '[E2E]%')");
  await pool.query("DELETE FROM tickets WHERE titre LIKE '[E2E]%' OR produit_id IN (SELECT id FROM produits WHERE nom LIKE '[E2E]%')");
  await pool.query("DELETE FROM alertes WHERE description LIKE '%[E2E]%'");
  await pool.query("DELETE FROM produits WHERE nom LIKE '[E2E]%'");

  console.log(`\n${reussis} réussis, ${echecs} échecs`);
  process.exitCode = echecs ? 1 : 0;
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => pool.end());