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
const ouNull = (v) => (v === '' || v === undefined ? null : v);

async function main() {
  const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM produits');
  if (n > 0) throw new Error(`La table produits contient déjà ${n} lignes : import annulé.`);

  const [services] = await pool.query('SELECT id, nom FROM services');
  const idService = Object.fromEntries(services.map((s) => [s.nom, s.id]));

  const cx = await pool.getConnection();
  try {
    await cx.beginTransaction(); // tout ou rien

    const idFourn = {};
    for (const f of lireCsv('fournisseurs.csv')) {
      const [r] = await cx.query(
        'INSERT INTO fournisseurs (nom, telephone, email, delai_livraison_jours) VALUES (?, ?, ?, ?)',
        [f.nom, f.telephone, f.email, Number(f.delai_livraison_jours)]
      );
      idFourn[f.nom] = r.insertId;
    }

    const idProduit = {};
    for (const p of lireCsv('produits.csv')) {
      const [r] = await cx.query(
        'INSERT INTO produits (nom, unite, seuil_alerte, fournisseur_id) VALUES (?, ?, ?, ?)',
        [p.nom, p.unite, Number(p.seuil_alerte), idFourn[p.fournisseur] ?? null]
      );
      idProduit[p.nom] = r.insertId;
    }

    // Les lots gardent leur numéro du CSV, car les mouvements y font référence
    for (const l of lireCsv('lots.csv')) {
      await cx.query(
        'INSERT INTO lots (id, produit_id, quantite_recue, quantite_restante, date_reception, date_peremption) VALUES (?, ?, ?, ?, ?, ?)',
        [Number(l.id), idProduit[l.produit], Number(l.quantite_recue), Number(l.quantite_restante), l.date_reception, ouNull(l.date_peremption)]
      );
    }

    const mouvements = lireCsv('mouvements_stock.csv').map((m) => [
      idProduit[m.produit], Number(m.lot_id), m.type, Number(m.quantite), m.motif, idService[m.service] ?? null, m.date,
    ]);
    for (let i = 0; i < mouvements.length; i += 1000) {
      await cx.query(
        'INSERT INTO mouvements_stock (produit_id, lot_id, type, quantite, motif, service_id, `date`) VALUES ?',
        [mouvements.slice(i, i + 1000)]
      );
    }

    // Les tickets de réapprovisionnement n'avaient pas encore de produit : on les relie
    let lies = 0;
    for (const t of lireCsv('tickets.csv')) {
      if (t.produit && idProduit[t.produit]) {
        await cx.query('UPDATE tickets SET produit_id = ? WHERE id = ?', [idProduit[t.produit], Number(t.id)]);
        lies++;
      }
    }

    await cx.commit();
    console.log(`Stock importé : ${Object.keys(idFourn).length} fournisseurs, ${Object.keys(idProduit).length} produits, ${mouvements.length} mouvements, ${lies} tickets reliés à un produit.`);
  } catch (e) {
    await cx.rollback();
    throw e;
  } finally {
    cx.release();
  }
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => pool.end());