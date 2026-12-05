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

  await pool.query("DELETE FROM produits WHERE nom LIKE '[TEST]%'");
  await pool.query("DELETE FROM fournisseurs WHERE nom LIKE '[TEST]%'");
  console.log(`\n${reussis} réussis, ${echecs} échecs`);
  process.exitCode = echecs ? 1 : 0;
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => pool.end());