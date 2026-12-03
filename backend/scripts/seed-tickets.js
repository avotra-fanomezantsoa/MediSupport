import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'csv-parse/sync';
import { pool } from '../src/config/db.js';

const DATA = path.join(import.meta.dirname, '..', 'seed-data');

function lireCsv(nom) {
  const fichier = path.join(DATA, nom);
  if (!fs.existsSync(fichier)) throw new Error(`Fichier introuvable : ${fichier}`);
  return parse(fs.readFileSync(fichier, 'utf8'), { columns: true, skip_empty_lines: true, bom: true });
}

// Dans le CSV, une case vide est du texte vide. Dans la base, on veut NULL.
const ouNull = (v) => (v === '' || v === undefined ? null : v);

// Construit un dictionnaire { nom: id } à partir d'une table
async function dictionnaire(sql, cle) {
  const [rows] = await pool.query(sql);
  return Object.fromEntries(rows.map((r) => [r[cle], r.id]));
}

// Retrouve l'id correspondant à un nom (ou à un email) ; vide = pas de lien
function lien(table, valeur, numeroTicket) {
  if (!valeur) return null;
  if (!(valeur in table)) throw new Error(`Valeur inconnue « ${valeur} » (ticket ${numeroTicket})`);
  return table[valeur];
}

async function main() {
  const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM tickets');
  if (n > 0) throw new Error(`La table tickets contient déjà ${n} lignes : import annulé.`);

  const services = await dictionnaire('SELECT id, nom FROM services', 'nom');
  const categories = await dictionnaire('SELECT id, nom FROM categories', 'nom');
  const utilisateurs = await dictionnaire('SELECT id, email FROM utilisateurs', 'email');
  const produits = await dictionnaire('SELECT id, nom FROM produits', 'nom');

  const lignes = lireCsv('tickets.csv');
  const connexion = await pool.getConnection();
  try {
    await connexion.beginTransaction(); // tout ou rien : si une ligne échoue, rien n'est enregistré
    for (const t of lignes) {
      await connexion.query(
        `INSERT INTO tickets (id, titre, description, urgence, statut, service_id, categorie_id,
           demandeur_id, technicien_id, produit_id, cree_le, echeance_sla, resolu_le, solution, cree_hors_ligne)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          Number(t.id), t.titre, t.description, t.urgence, t.statut,
          lien(services, t.service, t.id),
          lien(categories, t.categorie, t.id),
          lien(utilisateurs, t.demandeur_email, t.id),
          lien(utilisateurs, t.technicien_email, t.id),
          produits[t.produit] ?? null, // les produits seront importés à l'étape 2.7
          t.cree_le, t.echeance_sla, ouNull(t.resolu_le), ouNull(t.solution),
          t.cree_hors_ligne === 'oui' ? 1 : 0,
        ]
      );
    }
    await connexion.commit();
    console.log(`${lignes.length} tickets importés.`);
  } catch (e) {
    await connexion.rollback();
    throw e;
  } finally {
    connexion.release();
  }
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => pool.end());