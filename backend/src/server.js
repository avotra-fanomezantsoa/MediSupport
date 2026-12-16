import express from 'express';
import cors from 'cors';
import { pool } from './config/db.js';
import authRoutes from './routes/auth.js';
import { authentifier, autoriser } from './middleware/auth.js';
import utilisateursRoutes from './routes/utilisateurs.js';
import referencesRoutes from './routes/references.js';
import ticketsRoutes from './routes/tickets.js';
import fournisseursRoutes from './routes/fournisseurs.js';
import produitsRoutes from './routes/produits.js';
import mouvementsRoutes from './routes/mouvements.js';
import dashboardRoutes from './routes/dashboard.js';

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
app.use('/api/utilisateurs', utilisateursRoutes);
app.use('/api/references', referencesRoutes);
app.use('/api/tickets', ticketsRoutes);
app.use('/api/fournisseurs', fournisseursRoutes);
app.use('/api/produits', produitsRoutes);
app.use('/api/mouvements', mouvementsRoutes);
app.use('/api/dashboard', dashboardRoutes);


const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Serveur MediSupport sur http://localhost:${port}`);
});