import express from 'express';
import cors from 'cors';
import { pool } from './config/db.js';
import authRoutes from './routes/auth.js';
import { authentifier, autoriser } from './middleware/auth.js';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT VERSION() AS version');
    res.json({ status: 'ok', database: rows[0].version });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'erreur', message: err.message });
  }
});

app.use('/api/auth', authRoutes);

// Route de test temporaire, à supprimer plus tard
app.get('/api/test/responsable', authentifier, autoriser('responsable'), (req, res) => {
  res.json({ message: `Bienvenue ${req.utilisateur.nom}, accès responsable confirmé` });
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Serveur MediSupport sur http://localhost:${port}`);
});