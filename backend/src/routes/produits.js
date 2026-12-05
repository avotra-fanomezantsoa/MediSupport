import { Router } from 'express';
import { pool } from '../config/db.js';
import { authentifier, autoriser } from '../middleware/auth.js';

const router = Router();
router.use(authentifier);

// Le stock d'un produit = la somme des quantités restantes de ses lots
const SELECT = `
  SELECT p.id, p.nom, p.unite, p.seuil_alerte, p.fournisseur_id, f.nom AS fournisseur, p.actif,
         (SELECT COALESCE(SUM(l.quantite_restante), 0) FROM lots l WHERE l.produit_id = p.id) AS stock,
         (SELECT MIN(l.date_peremption) FROM lots l WHERE l.produit_id = p.id AND l.quantite_restante > 0) AS prochaine_peremption
  FROM produits p LEFT JOIN fournisseurs f ON f.id = p.fournisseur_id`;

// Ajoute « sous_seuil » : le stock est-il au niveau d'alerte ou en dessous ?
function enrichir(p) {
  const stock = Number(p.stock);
  return { ...p, stock, sous_seuil: stock <= p.seuil_alerte };
}

function lire(body) {
  const nom = (body?.nom || '').trim();
  const unite = (body?.unite || '').trim();
  const seuil = Number(body?.seuil_alerte);
  if (!nom || !unite) return { erreur: 'Le nom et l\'unité sont obligatoires' };
  if (!Number.isInteger(seuil) || seuil < 0) return { erreur: 'Le seuil d\'alerte doit être un nombre entier positif ou nul' };
  return { nom, unite, seuil, fournisseurId: body.fournisseur_id || null };
}

router.get('/', autoriser('technicien', 'responsable'), async (req, res) => {
  const [rows] = await pool.query(`${SELECT} ORDER BY p.nom`);
  res.json(rows.map(enrichir));
});

router.post('/', autoriser('responsable'), async (req, res) => {
  const d = lire(req.body);
  if (d.erreur) return res.status(400).json({ message: d.erreur });
  try {
    const [r] = await pool.query(
      'INSERT INTO produits (nom, unite, seuil_alerte, fournisseur_id) VALUES (?, ?, ?, ?)',
      [d.nom, d.unite, d.seuil, d.fournisseurId]
    );
    const [rows] = await pool.query(`${SELECT} WHERE p.id = ?`, [r.insertId]);
    res.status(201).json(enrichir(rows[0]));
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Un produit porte déjà ce nom' });
    throw err;
  }
});

router.put('/:id', autoriser('responsable'), async (req, res) => {
  const id = Number(req.params.id);
  const d = lire(req.body);
  if (d.erreur) return res.status(400).json({ message: d.erreur });
  try {
    await pool.query(
      'UPDATE produits SET nom = ?, unite = ?, seuil_alerte = ?, fournisseur_id = ?, actif = ? WHERE id = ?',
      [d.nom, d.unite, d.seuil, d.fournisseurId, req.body.actif ? 1 : 0, id]
    );
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Un produit porte déjà ce nom' });
    throw err;
  }
  const [rows] = await pool.query(`${SELECT} WHERE p.id = ?`, [id]);
  if (!rows[0]) return res.status(404).json({ message: 'Produit introuvable' });
  res.json(enrichir(rows[0]));
});

export default router;