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

async function main() {
  const claire = await connecter('claire.martin');
  const hery = await connecter('hery.rakoto');
  const marie = await connecter('marie.durand');

  console.log('Lecture');
  let r = await appel('GET', '/produits', claire);
  verifier('Claire voit les 15 produits avec leur stock', r.code === 200 && r.donnees.length === 15 && r.donnees.every((p) => typeof p.stock === 'number'));
  verifier("Au moins un produit est sous le seuil d'alerte", r.donnees.some((p) => p.sous_seuil));
  r = await appel('GET', '/produits', hery);
  verifier('Hery peut consulter les produits', r.code === 200);
  r = await appel('GET', '/produits', marie);
  verifier('Marie ne peut pas voir les produits (403)', r.code === 403);
  r = await appel('GET', '/fournisseurs', hery);
  verifier('Hery ne peut pas voir les fournisseurs (403)', r.code === 403);

  console.log('Création et modification');
  r = await appel('POST', '/fournisseurs', claire, { nom: '[TEST] Fournisseur', delai_livraison_jours: 2 });
  verifier('Claire crée un fournisseur (201)', r.code === 201);
  const idF = r.donnees?.id;
  r = await appel('POST', '/fournisseurs', claire, { nom: '[TEST] Mauvais', delai_livraison_jours: 500 });
  verifier('Un délai de 500 jours est refusé (400)', r.code === 400);
  r = await appel('POST', '/produits', claire, { nom: '[TEST] Produit', unite: 'boîte', seuil_alerte: 5, fournisseur_id: idF });
  verifier('Claire crée un produit (201)', r.code === 201 && r.donnees.stock === 0);
  const idP = r.donnees?.id;
  r = await appel('POST', '/produits', claire, { nom: '[TEST] Produit', unite: 'boîte', seuil_alerte: 5 });
  verifier('Un nom de produit déjà pris est refusé (409)', r.code === 409);
  r = await appel('PUT', `/produits/${idP}`, claire, { nom: '[TEST] Produit', unite: 'boîte', seuil_alerte: 9, actif: false });
  verifier('Claire modifie le seuil et désactive le produit', r.code === 200 && r.donnees.seuil_alerte === 9 && r.donnees.actif === 0);
  r = await appel('POST', '/produits', hery, { nom: '[TEST] Interdit', unite: 'x', seuil_alerte: 1 });
  verifier('Hery ne peut pas créer de produit (403)', r.code === 403);

    console.log('Entrées, sorties et lots');
  r = await appel('POST', '/produits', claire, { nom: '[TEST] Gants', unite: 'boîte', seuil_alerte: 4 });
  const pid = r.donnees?.id;
  r = await appel('POST', '/mouvements/entree', claire, { produit_id: pid, quantite: 10, date_peremption: '2027-03-01' });
  verifier('Entrée de 10 (lot A, périme en mars 2027)', r.code === 201 && r.donnees.stock === 10);
  r = await appel('POST', '/mouvements/entree', claire, { produit_id: pid, quantite: 20, date_peremption: '2027-01-01' });
  verifier('Entrée de 20 (lot B, périme en janvier 2027)', r.code === 201 && r.donnees.stock === 30);
  r = await appel('POST', '/mouvements/entree', claire, { produit_id: pid, quantite: 0 });
  verifier('Une entrée de 0 est refusée (400)', r.code === 400);
  r = await appel('POST', '/mouvements/entree', claire, { produit_id: pid, quantite: 5, date_peremption: '2020-01-01' });
  verifier('Un lot déjà périmé est refusé (400)', r.code === 400);
  r = await appel('POST', '/mouvements/entree', hery, { produit_id: pid, quantite: 5 });
  verifier('Un technicien ne peut pas enregistrer une entrée (403)', r.code === 403);
  r = await appel('POST', '/mouvements/sortie', claire, { produit_id: pid, quantite: 25, motif: 'Test' });
  verifier('Sortie de 25 : le stock passe à 5', r.code === 201 && r.donnees.stock === 5);
  r = await appel('GET', `/mouvements/lots?produit_id=${pid}&tous=1`, claire);
  const lotA = r.donnees?.find((l) => l.quantite_recue === 10);
  const lotB = r.donnees?.find((l) => l.quantite_recue === 20);
  verifier('Le lot qui périme le premier (B) est vidé en premier, il reste 5 dans A', lotB?.quantite_restante === 0 && lotA?.quantite_restante === 5);
  r = await appel('POST', '/mouvements/sortie', claire, { produit_id: pid, quantite: 6 });
  verifier('Sortie de 6 avec 5 en stock : refusée (400)', r.code === 400);
  r = await appel('POST', '/mouvements/sortie', claire, { produit_id: pid, quantite: -3 });
  verifier('Une quantité négative est refusée (400)', r.code === 400);
  r = await appel('POST', '/mouvements/correction', claire, { lot_id: lotA.id, nouvelle_quantite: 3, motif: 'Inventaire' });
  verifier("Correction d'inventaire : le lot A passe à 3", r.code === 201 && r.donnees.stock === 3);
  r = await appel('POST', '/mouvements/correction', claire, { lot_id: lotA.id, nouvelle_quantite: 99, motif: 'Erreur' });
  verifier('Une correction au-dessus de la quantité reçue est refusée (400)', r.code === 400);

  console.log('Sortie par un technicien');
  r = await appel('POST', '/mouvements/sortie', hery, { produit_id: pid, quantite: 1 });
  verifier('Un technicien doit indiquer un ticket (400)', r.code === 400);
  r = await appel('POST', '/tickets', marie, { titre: '[TEST] Besoin de gants', description: 'Test' });
  const tid = r.donnees?.id;
  r = await appel('POST', '/mouvements/sortie', hery, { produit_id: pid, quantite: 1, ticket_id: tid });
  verifier("Hery ne peut pas utiliser un ticket qui ne lui est pas assigné (403)", r.code === 403);
  await appel('PUT', `/tickets/${tid}/assigner`, hery, {});
  r = await appel('POST', '/mouvements/sortie', hery, { produit_id: pid, quantite: 1, ticket_id: tid });
  verifier('Hery enregistre une sortie liée à son ticket (201)', r.code === 201 && r.donnees.stock === 2);
  r = await appel('GET', `/mouvements?produit_id=${pid}`, claire);
  verifier("L'historique contient les mouvements, dont celui lié au ticket", r.code === 200 && r.donnees.mouvements.some((m) => m.ticket_id === tid));
  r = await appel('GET', '/mouvements', marie);
  verifier("Marie ne peut pas voir l'historique du stock (403)", r.code === 403);

    console.log('Alerte de seuil');
  r = await appel('GET', `/tickets?q=${encodeURIComponent('[TEST] Gants')}&limite=10`, claire);
  const auto = r.donnees?.tickets.filter((t) => t.produit === '[TEST] Gants' && t.titre.startsWith('Réapprovisionner')) ?? [];
  verifier('Passer sous le seuil a créé un seul ticket de réapprovisionnement', auto.length === 1);
  verifier('Ce ticket est automatique (sans demandeur), ouvert et lié au produit', auto[0]?.demandeur === null && auto[0]?.statut === 'ouvert');
  r = await appel('GET', '/tickets?file=1&limite=100', hery);
  verifier('Il apparaît dans la file des techniciens', !!r.donnees?.tickets.some((t) => t.id === auto[0]?.id));

  await pool.query("DELETE FROM mouvements_stock WHERE produit_id IN (SELECT id FROM produits WHERE nom LIKE '[TEST]%')");
  await pool.query("DELETE FROM lots WHERE produit_id IN (SELECT id FROM produits WHERE nom LIKE '[TEST]%')");
  await pool.query("DELETE FROM tickets WHERE produit_id IN (SELECT id FROM produits WHERE nom LIKE '[TEST]%')");
  await pool.query("DELETE FROM alertes WHERE description LIKE '%[TEST]%'");
  await pool.query("DELETE FROM tickets WHERE titre LIKE '[TEST]%'");
  await pool.query("DELETE FROM produits WHERE nom LIKE '[TEST]%'");
  await pool.query("DELETE FROM fournisseurs WHERE nom LIKE '[TEST]%'");
  console.log(`\n${reussis} réussis, ${echecs} échecs`);
  process.exitCode = echecs ? 1 : 0;
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => pool.end());