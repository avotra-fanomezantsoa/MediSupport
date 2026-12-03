import { Router } from 'express';
import { pool } from '../config/db.js';
import { authentifier } from '../middleware/auth.js';

const router = Router();

// Tout utilisateur connecté peut lire ces listes (le gardien du rôle n'est pas nécessaire ici)
router.use(authentifier);

router.get('/services', async (req, res) => {
  const [rows] = await pool.query('SELECT id, nom FROM services ORDER BY nom');
  res.json(rows);
});

router.get('/categories', async (req, res) => {
  const [rows] = await pool.query('SELECT id, nom FROM categories ORDER BY nom');
  res.json(rows);
});

export default router;