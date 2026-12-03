import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';
import { authentifier, autoriser } from '../middleware/auth.js';

const router = Router();
const ROLES = ['employé', 'technicien', 'responsable'];

// Un gardien à l'entrée de tout le fichier : badge valide ET rôle responsable
router.use(authentifier, autoriser('responsable'));

// La requête qu'on réutilise pour lire un utilisateur avec le nom de son service
const SELECT_UTILISATEUR = `
  SELECT u.id, u.nom, u.email, u.role, u.actif, u.service_id, s.nom AS service
  FROM utilisateurs u LEFT JOIN services s ON s.id = u.service_id`;

// LIRE : la liste de tous les utilisateurs
router.get('/', async (req, res) => {
  const [rows] = await pool.query(`${SELECT_UTILISATEUR} ORDER BY u.nom`);
  res.json(rows);
});

// CRÉER un utilisateur
router.post('/', async (req, res) => {
  const { nom, email, role, service_id, mot_de_passe } = req.body || {};
  if (!nom || !email || !ROLES.includes(role)) {
    return res.status(400).json({ message: 'Nom, email et rôle valides obligatoires' });
  }
  if (!mot_de_passe || mot_de_passe.length < 8) {
    return res.status(400).json({ message: 'Le mot de passe doit contenir au moins 8 caractères' });
  }
  try {
    const hash = await bcrypt.hash(mot_de_passe, 10); // on n'enregistre jamais le vrai mot de passe
    const [r] = await pool.query(
      'INSERT INTO utilisateurs (nom, email, mot_de_passe, role, service_id) VALUES (?, ?, ?, ?, ?)',
      [nom, email, hash, role, service_id || null]
    );
    const [rows] = await pool.query(`${SELECT_UTILISATEUR} WHERE u.id = ?`, [r.insertId]);
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Cet email est déjà utilisé' });
    throw err;
  }
});

// MODIFIER un utilisateur (nom, email, rôle, service, actif)
router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const { nom, email, role, service_id, actif } = req.body || {};
  if (!nom || !email || !ROLES.includes(role)) {
    return res.status(400).json({ message: 'Nom, email et rôle valides obligatoires' });
  }
  // Sécurité : la responsable ne peut pas se couper elle-même l'accès
  if (id === req.utilisateur.id && (!actif || role !== 'responsable')) {
    return res.status(400).json({ message: 'Vous ne pouvez pas désactiver votre compte ni changer votre propre rôle' });
  }
  try {
    await pool.query(
      'UPDATE utilisateurs SET nom = ?, email = ?, role = ?, service_id = ?, actif = ? WHERE id = ?',
      [nom, email, role, service_id || null, actif ? 1 : 0, id]
    );
    const [rows] = await pool.query(`${SELECT_UTILISATEUR} WHERE u.id = ?`, [id]);
    if (!rows[0]) return res.status(404).json({ message: 'Utilisateur introuvable' });
    res.json(rows[0]);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Cet email est déjà utilisé' });
    throw err;
  }
});

// CHANGER le mot de passe de quelqu'un
router.put('/:id/mot-de-passe', async (req, res) => {
  const id = Number(req.params.id);
  const { mot_de_passe } = req.body || {};
  if (!mot_de_passe || mot_de_passe.length < 8) {
    return res.status(400).json({ message: 'Le mot de passe doit contenir au moins 8 caractères' });
  }
  const [existe] = await pool.query('SELECT id FROM utilisateurs WHERE id = ?', [id]);
  if (!existe[0]) return res.status(404).json({ message: 'Utilisateur introuvable' });
  const hash = await bcrypt.hash(mot_de_passe, 10);
  await pool.query('UPDATE utilisateurs SET mot_de_passe = ? WHERE id = ?', [hash, id]);
  res.json({ message: 'Mot de passe modifié' });
});

export default router;