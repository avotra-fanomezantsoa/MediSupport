import { Router } from 'express';
import { pool } from '../config/db.js';
import { authentifier, autoriser } from '../middleware/auth.js';

const router = Router();
router.use(authentifier, autoriser('responsable'));

const nombre = (v) => (v === null || v === undefined ? null : Number(v));
const arrondi = (v, decimales = 1) => (v === null || v === undefined ? null : Math.round(Number(v) * 10 ** decimales) / 10 ** decimales);

router.get('/', async (req, res) => {
  // La période : 7, 30 ou 90 jours, sinon tout
  const jours = ['7', '30', '90'].includes(req.query.periode) ? Number(req.query.periode) : null;
  const condCree = jours ? 't.cree_le >= DATE_SUB(NOW(), INTERVAL ? DAY)' : '1 = 1';
  const condResolu = jours ? 't.resolu_le >= DATE_SUB(NOW(), INTERVAL ? DAY)' : '1 = 1';
  const p = jours ? [jours] : [];

  // Toutes les requêtes partent en même temps (plus rapide que l'une après l'autre)
  const [
    [[tick]], [[{ resolus }]], [[{ sousSeuil }]], [[{ alertes }]],
    [statuts], [categories], [services], [creesSemaine], [resolusSemaine], [[indic]], [techniciens],
  ] = await Promise.all([
    pool.query(`SELECT COALESCE(SUM(statut IN ('ouvert', 'en cours')), 0) AS ouverts,
                       COALESCE(SUM(statut IN ('ouvert', 'en cours') AND echeance_sla < NOW()), 0) AS en_retard
                FROM tickets`),
    pool.query(`SELECT COUNT(*) AS resolus FROM tickets t WHERE t.resolu_le IS NOT NULL AND ${condResolu}`, p),
    pool.query(`SELECT COUNT(*) AS sousSeuil FROM produits p
                WHERE p.actif = 1
                  AND (SELECT COALESCE(SUM(l.quantite_restante), 0) FROM lots l WHERE l.produit_id = p.id) <= p.seuil_alerte`),
    pool.query("SELECT COUNT(*) AS alertes FROM alertes WHERE etat = 'nouvelle'"),
    pool.query(`SELECT t.statut, COUNT(*) AS nombre FROM tickets t WHERE ${condCree} GROUP BY t.statut`, p),
    pool.query(`SELECT COALESCE(c.nom, 'Sans catégorie') AS categorie, COUNT(*) AS nombre
                FROM tickets t LEFT JOIN categories c ON c.id = t.categorie_id
                WHERE ${condCree} GROUP BY categorie ORDER BY nombre DESC`, p),
    pool.query(`SELECT COALESCE(s.nom, 'Sans service') AS service, COUNT(*) AS nombre
                FROM tickets t LEFT JOIN services s ON s.id = t.service_id
                WHERE ${condCree} GROUP BY service ORDER BY nombre DESC`, p),
    pool.query(`SELECT DATE_SUB(DATE(t.cree_le), INTERVAL WEEKDAY(t.cree_le) DAY) AS semaine, COUNT(*) AS n
                FROM tickets t WHERE ${condCree} GROUP BY semaine ORDER BY semaine`, p),
    pool.query(`SELECT DATE_SUB(DATE(t.resolu_le), INTERVAL WEEKDAY(t.resolu_le) DAY) AS semaine, COUNT(*) AS n
                FROM tickets t WHERE t.resolu_le IS NOT NULL AND ${condResolu} GROUP BY semaine ORDER BY semaine`, p),
    pool.query(`SELECT COUNT(*) AS n,
                       AVG(TIMESTAMPDIFF(MINUTE, t.cree_le, t.resolu_le)) / 60 AS heures,
                       100 * AVG(t.resolu_le <= t.echeance_sla) AS taux
                FROM tickets t WHERE t.resolu_le IS NOT NULL AND ${condResolu}`, p),
    pool.query(`SELECT u.id, u.nom,
                       (SELECT COUNT(*) FROM tickets x WHERE x.technicien_id = u.id AND x.statut IN ('ouvert', 'en cours')) AS en_cours,
                       COUNT(t.id) AS resolus,
                       AVG(TIMESTAMPDIFF(MINUTE, t.cree_le, t.resolu_le)) / 60 AS heures,
                       100 * AVG(t.resolu_le <= t.echeance_sla) AS taux
                FROM utilisateurs u
                LEFT JOIN tickets t ON t.technicien_id = u.id AND t.resolu_le IS NOT NULL AND ${condResolu}
                WHERE u.role = 'technicien' AND u.actif = 1
                GROUP BY u.id, u.nom ORDER BY resolus DESC`, p),
  ]);

  // On fusionne « créés » et « résolus » dans une seule liste par semaine
  const semaines = new Map();
  for (const r of creesSemaine) semaines.set(r.semaine, { semaine: r.semaine, crees: r.n, resolus: 0 });
  for (const r of resolusSemaine) {
    const s = semaines.get(r.semaine) ?? { semaine: r.semaine, crees: 0, resolus: 0 };
    s.resolus = r.n;
    semaines.set(r.semaine, s);
  }

  res.json({
    periode: jours ?? 'tout',
    compteurs: {
      ouverts: Number(tick.ouverts),
      en_retard: Number(tick.en_retard),
      resolus_periode: resolus,
      produits_sous_seuil: sousSeuil,
      alertes_non_traitees: alertes,
    },
    par_statut: ['ouvert', 'en cours', 'résolu', 'clôturé'].map((s) => ({ statut: s, nombre: statuts.find((x) => x.statut === s)?.nombre ?? 0 })),
    par_categorie: categories,
    par_service: services,
    par_semaine: [...semaines.values()].sort((a, b) => a.semaine.localeCompare(b.semaine)),
    indicateurs: { tickets_resolus: indic.n, heures_moyennes: arrondi(indic.heures), taux_sla: arrondi(indic.taux, 0) },
    techniciens: techniciens.map((t) => ({
      id: t.id, nom: t.nom, en_cours: t.en_cours, resolus: t.resolus, heures_moyennes: arrondi(t.heures), taux_sla: arrondi(t.taux, 0),
    })),
  });
});

export default router;