const API = `http://127.0.0.1:${process.env.PORT || 3000}/api`;
const MDP = process.env.SEED_PASSWORD;
let reussis = 0;
let echecs = 0;

async function appel(chemin, jeton) {
  const reponse = await fetch(API + chemin, { headers: jeton ? { Authorization: `Bearer ${jeton}` } : {} });
  return { code: reponse.status, donnees: await reponse.json().catch(() => null) };
}
function verifier(description, condition) {
  if (condition) { reussis++; console.log('  OK     ' + description); }
  else { echecs++; console.log('  ECHEC  ' + description); }
}
async function connecter(nom) {
  const reponse = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `${nom}@clinique-saint-louis.fr`, mot_de_passe: MDP }),
  });
  const { token } = await reponse.json();
  if (!token) throw new Error(`Connexion impossible pour ${nom}`);
  return token;
}
const somme = (liste) => liste.reduce((s, x) => s + x.nombre, 0);

async function main() {
  const claire = await connecter('claire.martin');
  const hery = await connecter('hery.rakoto');
  const marie = await connecter('marie.durand');

  console.log('Droits');
  verifier("Marie ne peut pas voir le tableau de bord (403)", (await appel('/dashboard', marie)).code === 403);
  verifier("Hery ne peut pas voir le tableau de bord (403)", (await appel('/dashboard', hery)).code === 403);

  console.log('Cohérence avec les listes');
  const d = (await appel('/dashboard?periode=tout', claire)).donnees;
  verifier('Claire reçoit toutes les rubriques', !!(d?.compteurs && d.par_statut && d.par_categorie && d.par_service && d.par_semaine && d.indicateurs && d.techniciens));
  const total = (await appel('/tickets?limite=1', claire)).donnees.total;
  verifier('Les tickets par statut totalisent tous les tickets', somme(d.par_statut) === total);
  verifier('Les tickets par catégorie totalisent tous les tickets', somme(d.par_categorie) === total);
  verifier('Les tickets par service totalisent tous les tickets', somme(d.par_service) === total);
  verifier('Le compteur « ouverts » égale la liste des tickets ouverts et en cours', d.compteurs.ouverts === (await appel('/tickets?actifs=1&limite=1', claire)).donnees.total);
  verifier('Le compteur « en retard » égale la liste des tickets en retard', d.compteurs.en_retard === (await appel('/tickets?retard=1&limite=1', claire)).donnees.total);
  const produits = (await appel('/produits', claire)).donnees;
  verifier('Le compteur « produits sous le seuil » égale la liste des produits', d.compteurs.produits_sous_seuil === produits.filter((p) => p.actif && p.sous_seuil).length);

  console.log('Périodes et indicateurs');
  const d7 = (await appel('/dashboard?periode=7', claire)).donnees;
  verifier('La période de 7 jours contient au plus autant de tickets que « tout »', somme(d7.par_statut) <= total);
  verifier('Le taux de SLA est un pourcentage entre 0 et 100', d.indicateurs.taux_sla >= 0 && d.indicateurs.taux_sla <= 100);
  verifier('Les trois techniciens sont dans le classement', ['Hery Rakoto', 'Sophie Laurent', 'Karim Benali'].every((n) => d.techniciens.some((t) => t.nom === n)));

  console.log(`\n${reussis} réussis, ${echecs} échecs`);
  process.exitCode = echecs ? 1 : 0;
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; });