import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';
import { authentifier } from '../middleware/auth.js';

const router = Router();

router.post('/login', async (req, res) => {
  const { email, mot_de_passe } = req.body || {};
  if (!email || !mot_de_passe) {
    return res.status(400).json({ message: 'Email et mot de passe obligatoires' });
  }

  const [rows] = await pool.query(
    `SELECT u.id, u.nom, u.email, u.mot_de_passe, u.role, s.nom AS service
     FROM utilisateurs u LEFT JOIN services s ON s.id = u.service_id
     WHERE u.email = ? AND u.actif = 1`,
    [email]
  );
  const u = rows[0];
  const ok = u && (await bcrypt.compare(mot_de_passe, u.mot_de_passe));
  if (!ok) return res.status(401).json({ message: 'Email ou mot de passe incorrect' });

  const token = jwt.sign({ id: u.id, role: u.role, nom: u.nom }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES || '8h',
  });
  res.json({ token, utilisateur: { id: u.id, nom: u.nom, email: u.email, role: u.role, service: u.service } });
});

router.get('/moi', authentifier, async (req, res) => {
  const [rows] = await pool.query(
    `SELECT u.id, u.nom, u.email, u.role, s.nom AS service
     FROM utilisateurs u LEFT JOIN services s ON s.id = u.service_id
     WHERE u.id = ? AND u.actif = 1`,
    [req.utilisateur.id]
  );
  if (!rows[0]) return res.status(401).json({ message: 'Compte introuvable ou désactivé' });
  res.json(rows[0]);
});

export default router;