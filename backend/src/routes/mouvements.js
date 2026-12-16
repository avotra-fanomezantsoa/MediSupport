import { Router } from 'express';
import { pool } from '../config/db.js';
import { authentifier, autoriser } from '../middleware/auth.js';
import { verifierSeuil } from '../lib/alertes.js';

const router = Router();
router.use(authentifier);

const DATE = /^\d{4}-\d{2}-\d{2}$/;

// Le stock d'un produit = somme des quantités restantes de ses lots
async function stockDe(cx, produitId) {
  const [[{ stock }]] = await cx.query(
    'SELECT COALESCE(SUM(quantite_restante), 0) AS stock FROM lots WHERE produit_id = ?', [produitId]);
  return Number(stock);
}

// ---------- LOTS ----------
router.get('/lots', autoriser('technicien', 'responsable'), async (req, res) => {
  const conditions = [];
  const valeurs = [];
  if (req.query.produit_id) { conditions.push('l.produit_id = ?'); valeurs.push(Number(req.query.produit_id)); }
  if (!req.query.tous) conditions.push('l.quantite_restante > 0'); // par défaut : lots non vides
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [lots] = await pool.query(
    `SELECT l.id, l.produit_id, p.nom AS produit, l.quantite_recue, l.quantite_restante,
            l.date_reception, l.date_peremption,
            (l.date_peremption IS NOT NULL AND l.date_peremption < CURDATE()) AS perime,
            DATEDIFF(l.date_peremption, CURDATE()) AS jours_avant_peremption
     FROM lots l JOIN produits p ON p.id = l.produit_id ${where}
     ORDER BY p.nom, l.date_peremption IS NULL, l.date_peremption, l.id`,
    valeurs
  );
  res.json(lots);
});

// ---------- HISTORIQUE des mouvements ----------
router.get('/', autoriser('responsable'), async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limite = Math.min(100, Math.max(1, Number(req.query.limite) || 20));
  const conditions = [];
  const valeurs = [];
  if (req.query.produit_id) { conditions.push('m.produit_id = ?'); valeurs.push(Number(req.query.produit_id)); }
  if (req.query.type) { conditions.push('m.type = ?'); valeurs.push(req.query.type); }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM mouvements_stock m ${where}`, valeurs);
  const [mouvements] = await pool.query(
    `SELECT m.id, m.\`date\` AS date, p.nom AS produit, m.lot_id, m.type, m.quantite, m.motif,
            s.nom AS service, m.ticket_id, u.nom AS auteur
     FROM mouvements_stock m
     JOIN produits p ON p.id = m.produit_id
     LEFT JOIN services s ON s.id = m.service_id
     LEFT JOIN utilisateurs u ON u.id = m.utilisateur_id
     ${where} ORDER BY m.\`date\` DESC, m.id DESC LIMIT ? OFFSET ?`,
    [...valeurs, limite, (page - 1) * limite]
  );
  res.json({ total, page, limite, mouvements });
});

// ---------- ENTRÉE : une livraison = un nouveau lot ----------
router.post('/entree', autoriser('responsable'), async (req, res) => {
  const u = req.utilisateur;
  const produitId = Number(req.body?.produit_id);
  const quantite = Number(req.body?.quantite);
  const reception = req.body?.date_reception || null;
  const peremption = req.body?.date_peremption || null;

  if (!Number.isInteger(quantite) || quantite <= 0 || quantite > 100000) {
    return res.status(400).json({ message: 'La quantité doit être un nombre entier positif' });
  }
  for (const d of [reception, peremption]) {
    if (d && !DATE.test(d)) return res.status(400).json({ message: 'Date invalide (format AAAA-MM-JJ)' });
  }
  if (peremption) {
    const [[{ passee }]] = await pool.query('SELECT ? < CURDATE() AS passee', [peremption]);
    if (passee) return res.status(400).json({ message: 'La date de péremption est déjà dépassée' });
    if (reception && peremption < reception) {
      return res.status(400).json({ message: 'La péremption ne peut pas précéder la réception' });
    }
  }

  const cx = await pool.getConnection();
  try {
    await cx.beginTransaction();
    const [p] = await cx.query('SELECT id, nom, seuil_alerte, actif FROM produits WHERE id = ? FOR UPDATE', [produitId]);
    if (!p[0]) { await cx.rollback(); return res.status(404).json({ message: 'Produit introuvable' }); }
    if (!p[0].actif) { await cx.rollback(); return res.status(400).json({ message: 'Ce produit est désactivé' }); }

    const [lot] = await cx.query(
      'INSERT INTO lots (produit_id, quantite_recue, quantite_restante, date_reception, date_peremption) VALUES (?, ?, ?, COALESCE(?, CURDATE()), ?)',
      [produitId, quantite, quantite, reception, peremption]
    );
    await cx.query(
      "INSERT INTO mouvements_stock (produit_id, lot_id, type, quantite, motif, utilisateur_id) VALUES (?, ?, 'entrée', ?, 'Livraison fournisseur', ?)",
      [produitId, lot.insertId, quantite, u.id]
    );
    const stock = await stockDe(cx, produitId);
    await cx.commit();
    res.status(201).json({ produit: p[0].nom, ajoute: quantite, stock, seuil_alerte: p[0].seuil_alerte, sous_seuil: stock <= p[0].seuil_alerte });
  } catch (e) {
    await cx.rollback();
    throw e;
  } finally {
    cx.release();
  }
});

// ---------- SORTIE : on prend dans le lot qui périme le premier ----------
router.post('/sortie', autoriser('technicien', 'responsable'), async (req, res) => {
  const u = req.utilisateur;
  const produitId = Number(req.body?.produit_id);
  const quantite = Number(req.body?.quantite);
  const motif = (req.body?.motif || '').trim() || 'Consommation du service';
  const ticketId = req.body?.ticket_id ? Number(req.body.ticket_id) : null;
  let serviceId = req.body?.service_id ? Number(req.body.service_id) : null;

  if (!Number.isInteger(quantite) || quantite <= 0 || quantite > 100000) {
    return res.status(400).json({ message: 'La quantité doit être un nombre entier positif' });
  }
  if (ticketId) {
    const [t] = await pool.query('SELECT statut, technicien_id, service_id FROM tickets WHERE id = ?', [ticketId]);
    if (!t[0]) return res.status(400).json({ message: 'Ticket introuvable' });
    if (u.role === 'technicien' && t[0].technicien_id !== u.id) {
      return res.status(403).json({ message: "Ce ticket ne vous est pas assigné" });
    }
    if (!['ouvert', 'en cours'].includes(t[0].statut)) {
      return res.status(400).json({ message: "Ce ticket n'est plus actif" });
    }
    serviceId = t[0].service_id ?? serviceId; // le service du ticket prime
  } else if (u.role === 'technicien') {
    return res.status(400).json({ message: 'Indiquez le ticket pour lequel vous utilisez ce produit' });
  }

  const cx = await pool.getConnection();
  try {
    await cx.beginTransaction();
    const [p] = await cx.query('SELECT id, nom, seuil_alerte, actif FROM produits WHERE id = ? FOR UPDATE', [produitId]);
    if (!p[0]) { await cx.rollback(); return res.status(404).json({ message: 'Produit introuvable' }); }
    if (!p[0].actif) { await cx.rollback(); return res.status(400).json({ message: 'Ce produit est désactivé' }); }

    // Les lots utilisables : non périmés, non vides, celui qui périme le plus tôt en premier
    const [lots] = await cx.query(
      `SELECT id, quantite_restante FROM lots
       WHERE produit_id = ? AND quantite_restante > 0 AND (date_peremption IS NULL OR date_peremption >= CURDATE())
       ORDER BY date_peremption IS NULL, date_peremption, id FOR UPDATE`,
      [produitId]
    );
    const disponible = lots.reduce((somme, l) => somme + l.quantite_restante, 0);
    if (quantite > disponible) {
      await cx.rollback();
      return res.status(400).json({ message: `Stock insuffisant : ${disponible} disponible(s), lots périmés exclus` });
    }

    let reste = quantite;
    for (const lot of lots) {
      if (reste === 0) break;
      const prise = Math.min(lot.quantite_restante, reste);
      await cx.query('UPDATE lots SET quantite_restante = quantite_restante - ? WHERE id = ?', [prise, lot.id]);
      await cx.query(
        "INSERT INTO mouvements_stock (produit_id, lot_id, type, quantite, motif, service_id, ticket_id, utilisateur_id) VALUES (?, ?, 'sortie', ?, ?, ?, ?, ?)",
        [produitId, lot.id, prise, motif, serviceId, ticketId, u.id]
      );
      reste -= prise;
    }
    const stock = await stockDe(cx, produitId);
    const ticketReappro = await verifierSeuil(cx, produitId, stock);
    await cx.commit();
    res.status(201).json({ produit: p[0].nom, retire: quantite, stock, seuil_alerte: p[0].seuil_alerte, sous_seuil: stock <= p[0].seuil_alerte, ticket_reappro: ticketReappro });
  } catch (e) {
    await cx.rollback();
    throw e;
  } finally {
    cx.release();
  }
});

// ---------- CORRECTION D'INVENTAIRE ----------
router.post('/correction', autoriser('responsable'), async (req, res) => {
  const u = req.utilisateur;
  const lotId = Number(req.body?.lot_id);
  const nouvelle = Number(req.body?.nouvelle_quantite);
  const motif = (req.body?.motif || '').trim();
  if (!Number.isInteger(nouvelle) || nouvelle < 0) {
    return res.status(400).json({ message: 'La quantité doit être un nombre entier positif ou nul' });
  }
  if (!motif) return res.status(400).json({ message: 'Le motif est obligatoire' });

  const cx = await pool.getConnection();
  try {
    await cx.beginTransaction();
    const [l] = await cx.query(
      `SELECT l.id, l.produit_id, l.quantite_recue, l.quantite_restante, p.nom, p.seuil_alerte
       FROM lots l JOIN produits p ON p.id = l.produit_id WHERE l.id = ? FOR UPDATE`,
      [lotId]
    );
    if (!l[0]) { await cx.rollback(); return res.status(404).json({ message: 'Lot introuvable' }); }
    if (nouvelle > l[0].quantite_recue) {
      await cx.rollback();
      return res.status(400).json({ message: `La quantité ne peut pas dépasser la quantité reçue (${l[0].quantite_recue})` });
    }
    const difference = nouvelle - l[0].quantite_restante; // négative = on retire du stock
    if (difference === 0) { await cx.rollback(); return res.status(400).json({ message: 'La quantité est déjà celle-ci' }); }

    await cx.query('UPDATE lots SET quantite_restante = ? WHERE id = ?', [nouvelle, lotId]);
    await cx.query(
      "INSERT INTO mouvements_stock (produit_id, lot_id, type, quantite, motif, utilisateur_id) VALUES (?, ?, 'correction', ?, ?, ?)",
      [l[0].produit_id, lotId, difference, motif, u.id]
    );
    const stock = await stockDe(cx, l[0].produit_id);
    const ticketReappro = await verifierSeuil(cx, l[0].produit_id, stock);
    await cx.commit();
    res.status(201).json({ produit: l[0].nom, difference, stock, seuil_alerte: l[0].seuil_alerte, sous_seuil: stock <= l[0].seuil_alerte, ticket_reappro: ticketReappro });
  } catch (e) {
    await cx.rollback();
    throw e;
  } finally {
    cx.release();
  }
});

export default router;