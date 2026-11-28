import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'csv-parse/sync';
import bcrypt from 'bcryptjs';
import { pool } from '../src/config/db.js';

const DATA = path.join(import.meta.dirname, '..', 'seed-data');

function lire(nom) {
  const fichier = path.join(DATA, nom);
  if (!fs.existsSync(fichier)) throw new Error(`Fichier introuvable : ${fichier}`);
  return parse(fs.readFileSync(fichier, 'utf8'), { columns: true, skip_empty_lines: true, bom: true });
}

async function main() {
  if (!process.env.SEED_PASSWORD) throw new Error('SEED_PASSWORD manquant dans .env');

  for (const s of lire('services.csv'))
    await pool.query('INSERT IGNORE INTO services (nom) VALUES (?)', [s.nom]);
  for (const c of lire('categories.csv'))
    await pool.query('INSERT IGNORE INTO categories (nom) VALUES (?)', [c.nom]);
  for (const p of lire('parametres_sla.csv'))
    await pool.query('INSERT IGNORE INTO parametres_sla (urgence, delai_heures) VALUES (?, ?)', [p.urgence, Number(p.delai_heures)]);

  const [services] = await pool.query('SELECT id, nom FROM services');
  const idService = Object.fromEntries(services.map((s) => [s.nom, s.id]));
  const hash = await bcrypt.hash(process.env.SEED_PASSWORD, 10);

  for (const u of lire('utilisateurs.csv'))
    await pool.query(
      'INSERT IGNORE INTO utilisateurs (nom, email, mot_de_passe, role, service_id) VALUES (?, ?, ?, ?, ?)',
      [u.nom, u.email, hash, u.role, idService[u.service] ?? null]
    );

  const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM utilisateurs');
  console.log(`Référentiels importés. Utilisateurs en base : ${n}`);
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => pool.end());