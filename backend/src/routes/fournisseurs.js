import { Router } from 'express';
import { pool } from '../config/db.js';
import { authentifier, autoriser } from '../middleware/auth.js';

const router = Router();
router.use(authentifier, autoriser('responsable'));

const SELECT = `
  SELECT f.id, f.nom, f.telephone, f.email, f.delai_livraison_jours, f.actif,
         (SELECT COUNT(*) FROM produits p WHERE p.fournisseur_id = f.id) AS nb_produits
  FROM fournisseurs f`;

// Vérifie les données reçues et renvoie soit les données propres, soit une erreur
function lire(body) {
  const nom = (body?.nom || '').trim();
  const delai = Number(body?.delai_livraison_jours);
  if (!nom) return { erreur: 'Le nom est obligatoire' };
  if (!Number.isInteger(delai) || delai < 0 || delai > 90) {
    return { erreur: 'Le délai de livraison doit être un nombre de jours entre 0 et 90' };
  }
  return { nom, telephone: body.telephone || null, email: body.email || null, delai };
}

router.get('/', async (req, res) => {
  const [rows] = await pool.query(`${SELECT} ORDER BY f.nom`);
  res.json(rows);
});

router.post('/', async (req, res) => {
  const d = lire(req.body);
  if (d.erreur) return res.status(400).json({ message: d.erreur });
  const [r] = await pool.query(
    'INSERT INTO fournisseurs (nom, telephone, email, delai_livraison_jours) VALUES (?, ?, ?, ?)',
    [d.nom, d.telephone, d.email, d.delai]
  );
  const [rows] = await pool.query(`${SELECT} WHERE f.id = ?`, [r.insertId]);
  res.status(201).json(rows[0]);
});

router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const d = lire(req.body);
  if (d.erreur) return res.status(400).json({ message: d.erreur });
  await pool.query(
    'UPDATE fournisseurs SET nom = ?, telephone = ?, email = ?, delai_livraison_jours = ?, actif = ? WHERE id = ?',
    [d.nom, d.telephone, d.email, d.delai, req.body.actif ? 1 : 0, id]
  );
  const [rows] = await pool.query(`${SELECT} WHERE f.id = ?`, [id]);
  if (!rows[0]) return res.status(404).json({ message: 'Fournisseur introuvable' });
  res.json(rows[0]);
});

export default router;