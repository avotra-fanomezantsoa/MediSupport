import { pool } from '../src/config/db.js';

const API = `http://127.0.0.1:${process.env.PORT || 3000}/api`;
const MDP = process.env.SEED_PASSWORD;
const DOMAINE = '@clinique-saint-louis.fr';
let reussis = 0;
let echecs = 0;

// Envoie une demande au serveur et renvoie le code de réponse et les données
async function appel(methode, chemin, jeton, corps) {
  const reponse = await fetch(API + chemin, {
    method: methode,
    headers: { 'Content-Type': 'application/json', ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}) },
    body: corps ? JSON.stringify(corps) : undefined,
  });
  const donnees = await reponse.json().catch(() => null);
  return { code: reponse.status, donnees };
}

function verifier(description, condition) {
  if (condition) { reussis++; console.log('  OK     ' + description); }
  else { echecs++; console.log('  ECHEC  ' + description); }
}

async function connecter(nom) {
  const r = await appel('POST', '/auth/login', null, { email: nom + DOMAINE, mot_de_passe: MDP });
  if (!r.donnees?.token) throw new Error(`Connexion impossible pour ${nom}`);
  return r.donnees.token;
}

async function main() {
  const marie = await connecter('marie.durand');
  const thomas = await connecter('thomas.bernard');
  const hery = await connecter('hery.rakoto');
  const claire = await connecter('claire.martin');

  console.log('Création');
  let r = await appel('POST', '/tickets', marie, { titre: '[TEST] Ecran noir au demarrage', description: 'Test automatique', urgence: 'urgente' });
  verifier('Marie crée un ticket (201)', r.code === 201);
  const id = r.donnees?.id;
  verifier('Le ticket est ouvert', r.donnees?.statut === 'ouvert');
  verifier("L'échéance SLA est calculée", !!r.donnees?.echeance_sla);
  r = await appel('POST', '/tickets', hery, { titre: '[TEST] Interdit', description: 'x' });
  verifier('Un technicien ne peut pas créer de ticket (403)', r.code === 403);
  r = await appel('POST', '/tickets', marie, { titre: 'abc', description: 'x' });
  verifier('Un titre trop court est refusé (400)', r.code === 400);

  console.log('Visibilité');
  r = await appel('GET', '/tickets?limite=100', marie);
  verifier('Marie ne voit que ses propres tickets', r.code === 200 && r.donnees.tickets.length > 0 && r.donnees.tickets.every((t) => t.demandeur === 'Marie Durand'));
  r = await appel('GET', `/tickets/${id}`, thomas);
  verifier('Thomas ne peut pas voir le ticket de Marie (403)', r.code === 403);
  r = await appel('GET', '/tickets?file=1&limite=100', hery);
  verifier('Le ticket de Marie est dans la file non assignée de Hery', !!r.donnees?.tickets?.some((t) => t.id === id));
  r = await appel('GET', '/tickets?limite=1', claire);
  verifier('Claire voit tous les tickets (400 ou plus)', r.donnees?.total >= 400);
  r = await appel('GET', '/tickets');
  verifier('Sans token : refusé (401)', r.code === 401);

  console.log('Traitement par le technicien');
  r = await appel('PUT', `/tickets/${id}/statut`, hery, { statut: 'en cours' });
  verifier("Hery ne peut pas modifier un ticket qui n'est pas à lui (403)", r.code === 403);
  r = await appel('PUT', `/tickets/${id}/assigner`, hery, {});
  verifier('Hery prend le ticket en charge', r.code === 200 && r.donnees?.technicien === 'Hery Rakoto');
  r = await appel('PUT', `/tickets/${id}/statut`, hery, { statut: 'résolu' });
  verifier('Passer de ouvert à résolu directement est refusé (400)', r.code === 400);
  r = await appel('PUT', `/tickets/${id}/statut`, hery, { statut: 'en cours' });
  verifier('Hery passe le ticket en cours', r.code === 200 && r.donnees?.statut === 'en cours');
  r = await appel('PUT', `/tickets/${id}/statut`, hery, { statut: 'résolu' });
  verifier('Résoudre sans solution est refusé (400)', r.code === 400);
  r = await appel('PUT', `/tickets/${id}/statut`, hery, { statut: 'résolu', solution: 'Câble vidéo remplacé.' });
  verifier('Hery résout le ticket avec une solution', r.code === 200 && r.donnees?.statut === 'résolu' && !!r.donnees?.resolu_le);

  console.log('Clôture par le demandeur');
  r = await appel('PUT', `/tickets/${id}/statut`, thomas, { statut: 'clôturé' });
  verifier('Thomas ne peut pas clôturer le ticket de Marie (403)', r.code === 403);
  r = await appel('PUT', `/tickets/${id}/statut`, marie, { statut: 'clôturé' });
  verifier('Marie confirme la résolution (clôturé)', r.code === 200 && r.donnees?.statut === 'clôturé');

  console.log('Réaffectation par la responsable');
  r = await appel('POST', '/tickets', marie, { titre: '[TEST] Imprimante bloquée', description: 'Test automatique' });
  const id2 = r.donnees?.id;
  const liste = await appel('GET', '/utilisateurs', claire);
  const karim = liste.donnees?.find((x) => x.email === 'karim.benali' + DOMAINE);
  r = await appel('PUT', `/tickets/${id2}/assigner`, claire, { technicien_id: karim?.id });
  verifier('Claire assigne un ticket à Karim', r.code === 200 && r.donnees?.technicien === 'Karim Benali');
  r = await appel('PUT', `/tickets/${id2}/assigner`, marie, {});
  verifier('Une employée ne peut pas assigner un ticket (403)', r.code === 403);

    console.log('Retards et tris');
  r = await appel('GET', `/tickets/${id2}`, claire);
  verifier("Un ticket tout neuf n'est pas en retard", r.donnees?.en_retard === 0 && r.donnees?.minutes_restantes > 0);
  r = await appel('GET', '/tickets?retard=1&limite=100', claire);
  verifier('Le filtre retard ne renvoie que des tickets en retard', r.donnees?.total > 0 && r.donnees.tickets.every((t) => t.en_retard === 1));
  r = await appel('GET', '/tickets?statut=clôturé&limite=50', claire);
  verifier('Un ticket clôturé indique si son délai a été respecté', r.donnees?.tickets.every((t) => t.sla_respecte === 0 || t.sla_respecte === 1));
  r = await appel('GET', '/tickets?file=1&tri=urgence&limite=100', hery);
  const rang = { urgente: 0, normale: 1, faible: 2 };
  const rangs = r.donnees?.tickets.map((t) => rang[t.urgence]) ?? [];
  verifier('Le tri par urgence place les urgents en premier', rangs.length > 0 && rangs.every((x, i) => i === 0 || rangs[i - 1] <= x));

  console.log('Modification par la responsable');
  const avant = (await appel('GET', `/tickets/${id2}`, claire)).donnees?.echeance_sla;
  r = await appel('PUT', `/tickets/${id2}`, claire, { urgence: 'faible' });
  verifier("Claire change l'urgence et l'échéance est recalculée", r.code === 200 && r.donnees?.urgence === 'faible' && r.donnees?.echeance_sla !== avant);
  r = await appel('PUT', `/tickets/${id2}`, claire, { urgence: 'immédiate' });
  verifier('Une urgence inconnue est refusée (400)', r.code === 400);
  r = await appel('PUT', `/tickets/${id2}`, marie, { urgence: 'urgente' });
  verifier("Une employée ne peut pas changer l'urgence (403)", r.code === 403);

    console.log('Historique et commentaires');
  r = await appel('GET', `/tickets/${id}/historique`, marie);
  const actions = r.donnees?.map((h) => h.action) ?? [];
  verifier("L'historique contient création, assignation et changements de statut", actions.includes('création') && actions.includes('assignation') && actions.filter((a) => a === 'changement de statut').length >= 3);
  r = await appel('POST', `/tickets/${id2}/commentaires`, marie, { texte: 'Le problème continue.' });
  verifier('Marie ajoute un commentaire (201)', r.code === 201);
  r = await appel('POST', `/tickets/${id2}/commentaires`, claire, { texte: 'Note pour les techniciens', interne: true });
  verifier('Claire ajoute une note interne (201)', r.code === 201);
  r = await appel('GET', `/tickets/${id2}/commentaires`, marie);
  verifier('Marie ne voit pas la note interne', r.donnees?.length === 1 && r.donnees[0].interne === 0);
  r = await appel('GET', `/tickets/${id2}/commentaires`, claire);
  verifier('Claire voit les deux commentaires', r.donnees?.length === 2);
  r = await appel('POST', `/tickets/${id2}/commentaires`, thomas, { texte: 'Intrusion' });
  verifier('Thomas ne peut pas commenter le ticket de Marie (403)', r.code === 403);
  r = await appel('POST', `/tickets/${id}/commentaires`, marie, { texte: 'Après clôture' });
  verifier('Un ticket clôturé refuse les commentaires (400)', r.code === 400);
  r = await appel('POST', `/tickets/${id2}/commentaires`, marie, { texte: '' });
  verifier('Un commentaire vide est refusé (400)', r.code === 400);
 
  await pool.query("DELETE FROM tickets WHERE titre LIKE '[TEST]%'"); // nettoyage
  console.log(`\n${reussis} réussis, ${echecs} échecs`);
  process.exitCode = echecs ? 1 : 0;
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => pool.end());