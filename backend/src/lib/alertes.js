// Appelée après un mouvement, DANS la transaction (cx = la connexion de la transaction).
// Si le stock est au seuil ou en dessous et qu'aucun ticket de réapprovisionnement n'est actif
// pour ce produit, elle crée le ticket, son historique et une alerte.
// Elle renvoie le numéro du ticket créé, ou null.
export async function verifierSeuil(cx, produitId, stock) {
  const [[p]] = await cx.query(
    `SELECT p.nom, p.unite, p.seuil_alerte, f.nom AS fournisseur, f.delai_livraison_jours AS delai
     FROM produits p LEFT JOIN fournisseurs f ON f.id = p.fournisseur_id WHERE p.id = ?`,
    [produitId]
  );
  if (!p || stock > p.seuil_alerte) return null;

  // Un ticket de réapprovisionnement est-il déjà en cours pour ce produit ?
  const [deja] = await cx.query(
    "SELECT id FROM tickets WHERE produit_id = ? AND titre LIKE 'Réapprovisionner :%' AND statut IN ('ouvert', 'en cours') LIMIT 1",
    [produitId]
  );
  if (deja[0]) return null;

  const urgence = stock === 0 ? 'urgente' : 'normale';
  const [[categorie]] = await cx.query("SELECT id FROM categories WHERE nom = 'Réapprovisionnement'");
  const [[sla]] = await cx.query('SELECT delai_heures FROM parametres_sla WHERE urgence = ?', [urgence]);

  const description =
    `Le stock de « ${p.nom} » est passé sous le seuil d'alerte (${stock} ${p.unite} restant(s), seuil : ${p.seuil_alerte}).` +
    (p.fournisseur ? ` Fournisseur : ${p.fournisseur}, livraison sous ${p.delai} jour(s).` : '');

  const [ticket] = await cx.query(
    `INSERT INTO tickets (titre, description, urgence, statut, categorie_id, produit_id, echeance_sla)
     VALUES (?, ?, ?, 'ouvert', ?, ?, DATE_ADD(NOW(), INTERVAL ? HOUR))`,
    [`Réapprovisionner : ${p.nom}`, description, urgence, categorie?.id ?? null, produitId, sla?.delai_heures ?? 24]
  );
  await cx.query(
    "INSERT INTO historique_tickets (ticket_id, utilisateur_id, action, nouvelle_valeur) VALUES (?, NULL, 'création', 'ouvert')",
    [ticket.insertId]
  );
  await cx.query(
    "INSERT INTO alertes (type, description, reference_id) VALUES ('stock', ?, ?)",
    [`Stock bas : ${p.nom} (${stock} restant(s), seuil ${p.seuil_alerte}). Ticket n°${ticket.insertId} créé.`, produitId]
  );
  return ticket.insertId;
}