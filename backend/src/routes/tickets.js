import { Router } from 'express';
import { pool } from '../config/db.js';
import { authentifier, autoriser } from '../middleware/auth.js';

const router = Router();
router.use(authentifier); // tout ce fichier exige d'être connecté

const URGENCES = ['faible', 'normale', 'urgente'];

// La « chaîne » des statuts : de quel statut on peut aller vers lesquels
const TRANSITIONS = {
  'ouvert': ['en cours'],
  'en cours': ['résolu'],
  'résolu': ['clôturé', 'en cours'], // « en cours » = le ticket est rouvert
  'clôturé': [],
};

// La requête qui lit un ticket avec les noms (service, catégorie, personnes) au lieu des numéros
const SELECT_TICKET = `
  SELECT t.id, t.titre, t.description, t.urgence, t.statut,
         t.service_id, s.nom AS service,
         t.categorie_id, c.nom AS categorie,
         t.demandeur_id, d.nom AS demandeur,
         t.technicien_id, te.nom AS technicien,
         p.nom AS produit,
         t.cree_le, t.echeance_sla, t.resolu_le, t.solution, t.cree_hors_ligne,
         (t.statut IN ('ouvert', 'en cours') AND t.echeance_sla < NOW()) AS en_retard,
         CASE WHEN t.resolu_le IS NULL THEN NULL
              ELSE (t.resolu_le <= t.echeance_sla) END AS sla_respecte,
         CASE WHEN t.statut IN ('ouvert', 'en cours')
              THEN TIMESTAMPDIFF(MINUTE, NOW(), t.echeance_sla) END AS minutes_restantes
  FROM tickets t
  LEFT JOIN services s ON s.id = t.service_id
  LEFT JOIN categories c ON c.id = t.categorie_id
  LEFT JOIN utilisateurs d ON d.id = t.demandeur_id
  LEFT JOIN utilisateurs te ON te.id = t.technicien_id
  LEFT JOIN produits p ON p.id = t.produit_id`;

async function lireTicket(id) {
  const [rows] = await pool.query(`${SELECT_TICKET} WHERE t.id = ?`, [id]);
  return rows[0];
}

// Qui a le droit de voir un ticket précis ?
function peutVoir(ticket, u) {
  if (u.role === 'responsable') return true;
  if (u.role === 'employé') return ticket.demandeur_id === u.id;
  // technicien : les siens, ceux qui ne sont à personne, et les tickets terminés (historique)
  return ticket.technicien_id === u.id || ticket.technicien_id === null
    || ['résolu', 'clôturé'].includes(ticket.statut);
}

// Écrit une ligne dans l'historique du ticket
async function journaliser(ticketId, utilisateurId, action, ancienne = null, nouvelle = null) {
  await pool.query(
    'INSERT INTO historique_tickets (ticket_id, utilisateur_id, action, ancienne_valeur, nouvelle_valeur) VALUES (?, ?, ?, ?, ?)',
    [ticketId, utilisateurId, action, ancienne, nouvelle]
  );
}

// ---------- LISTER ----------
router.get('/', async (req, res) => {
  const u = req.utilisateur;
  const { statut, urgence, categorie_id, service_id, technicien_id, q, file, retard, actifs  } = req.query;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limite = Math.min(100, Math.max(1, Number(req.query.limite) || 20));
    // Les seuls tris permis. On choisit dans NOTRE liste, jamais dans un texte envoyé par l'utilisateur.
  const ORDRES = {
    recent: 't.cree_le DESC',
    urgence: "FIELD(t.urgence, 'urgente', 'normale', 'faible'), t.echeance_sla ASC",
  };
  const ordre = ORDRES[req.query.tri] || ORDRES.recent;

  // On construit le WHERE morceau par morceau
  const conditions = [];
  const valeurs = [];

  // 1) Ce que cette personne a le droit de voir
  if (u.role === 'employé') {
    conditions.push('t.demandeur_id = ?');
    valeurs.push(u.id);
  } else if (file) {
    conditions.push("t.technicien_id IS NULL AND t.statut = 'ouvert'"); // la file non assignée
  } else if (u.role === 'technicien') {
    conditions.push('t.technicien_id = ?');
    valeurs.push(u.id);
  }

  // 2) Les filtres choisis par l'utilisateur
  if (statut) { conditions.push('t.statut = ?'); valeurs.push(statut); }
  if (urgence) { conditions.push('t.urgence = ?'); valeurs.push(urgence); }
  if (categorie_id) { conditions.push('t.categorie_id = ?'); valeurs.push(Number(categorie_id)); }
  if (service_id) { conditions.push('t.service_id = ?'); valeurs.push(Number(service_id)); }
  if (technicien_id && u.role === 'responsable') { conditions.push('t.technicien_id = ?'); valeurs.push(Number(technicien_id)); }
  if (q) { conditions.push('(t.titre LIKE ? OR t.description LIKE ?)'); valeurs.push(`%${q}%`, `%${q}%`); }
  if (retard) conditions.push("t.statut IN ('ouvert', 'en cours') AND t.echeance_sla < NOW()");
  if (actifs) conditions.push("t.statut IN ('ouvert', 'en cours')");

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM tickets t ${where}`, valeurs);
  const [tickets] = await pool.query(
    `${SELECT_TICKET} ${where} ORDER BY ${ordre} LIMIT ? OFFSET ?`,
    [...valeurs, limite, (page - 1) * limite]
  );
  res.json({ total, page, limite, tickets });
});

// Compteurs de l'accueil (selon le rôle de la personne connectée)
router.get('/resume', async (req, res) => {
  const u = req.utilisateur;
  let where = '';
  const valeurs = [];
  if (u.role === 'employé') { where = 'WHERE demandeur_id = ?'; valeurs.push(u.id); }
  else if (u.role === 'technicien') { where = 'WHERE technicien_id = ?'; valeurs.push(u.id); }
  const [[r]] = await pool.query(
    `SELECT COALESCE(SUM(statut = 'ouvert'), 0) AS ouvert,
            COALESCE(SUM(statut = 'en cours'), 0) AS en_cours,
            COALESCE(SUM(statut = 'résolu'), 0) AS resolu,
            COALESCE(SUM(statut = 'clôturé'), 0) AS cloture,
            COALESCE(SUM(statut IN ('ouvert', 'en cours') AND echeance_sla < NOW()), 0) AS en_retard
     FROM tickets ${where}`,
    valeurs
  );
  res.json(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Number(v)])));
});


// ---------- DÉTAILLER ----------
router.get('/:id', async (req, res) => {
  const ticket = await lireTicket(Number(req.params.id));
  if (!ticket) return res.status(404).json({ message: 'Ticket introuvable' });
  if (!peutVoir(ticket, req.utilisateur)) return res.status(403).json({ message: 'Vous ne pouvez pas voir ce ticket' });
  res.json(ticket);
});

// ---------- CRÉER (employé seulement) ----------
router.post('/', autoriser('employé'), async (req, res) => {
  const u = req.utilisateur;
  const { titre, description, categorie_id, cree_hors_ligne } = req.body || {};
  const urgence = req.body?.urgence || 'normale';

  if (!titre || titre.trim().length < 5 || titre.trim().length > 100) {
    return res.status(400).json({ message: 'Le titre doit contenir entre 5 et 100 caractères' });
  }
  if (!description || !description.trim()) {
    return res.status(400).json({ message: 'La description est obligatoire' });
  }
  if (!URGENCES.includes(urgence)) {
    return res.status(400).json({ message: 'Urgence invalide' });
  }

  // Par défaut, le service du ticket est celui de l'employé
  let service_id = req.body?.service_id || null;
  if (!service_id) {
    const [moi] = await pool.query('SELECT service_id FROM utilisateurs WHERE id = ?', [u.id]);
    service_id = moi[0]?.service_id ?? null;
  }

  // L'échéance = maintenant + le délai de cette urgence (table parametres_sla)
  const [sla] = await pool.query('SELECT delai_heures FROM parametres_sla WHERE urgence = ?', [urgence]);
  const delai = sla[0]?.delai_heures ?? 24;

  const [r] = await pool.query(
    `INSERT INTO tickets (titre, description, urgence, service_id, categorie_id, demandeur_id, echeance_sla, cree_hors_ligne)
     VALUES (?, ?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? HOUR), ?)`,
    [titre.trim(), description.trim(), urgence, service_id, categorie_id || null, u.id, delai, cree_hors_ligne ? 1 : 0]
  );
  await journaliser(r.insertId, u.id, 'création', null, 'ouvert');
  res.status(201).json(await lireTicket(r.insertId));
});

// ---------- CHANGER LE STATUT ----------
router.put('/:id/statut', async (req, res) => {
  const u = req.utilisateur;
  const id = Number(req.params.id);
  const { statut: nouveau, solution } = req.body || {};

  const ticket = await lireTicket(id);
  if (!ticket) return res.status(404).json({ message: 'Ticket introuvable' });
  if (!peutVoir(ticket, u)) return res.status(403).json({ message: 'Vous ne pouvez pas modifier ce ticket' });

  // Ce passage existe-t-il dans la chaîne ?
  if (!(TRANSITIONS[ticket.statut] || []).includes(nouveau)) {
    return res.status(400).json({ message: `Passage impossible de « ${ticket.statut} » à « ${nouveau} »` });
  }

  // Cette personne a-t-elle le droit de faire ce passage ?
  if (u.role === 'employé') {
    if (ticket.statut !== 'résolu') {
      return res.status(403).json({ message: 'Vous pouvez seulement confirmer ou rouvrir un ticket résolu' });
    }
    if (nouveau === 'en cours') {
      const jours = (Date.now() - new Date(ticket.resolu_le.replace(' ', 'T'))) / 86400000;
      if (jours > 7) {
        return res.status(400).json({ message: 'Ce ticket est résolu depuis plus de 7 jours : il ne peut plus être rouvert' });
      }
    }
  } else if (u.role === 'technicien') {
    if (ticket.technicien_id !== u.id) {
      return res.status(403).json({ message: "Ce ticket ne vous est pas assigné : prenez-le d'abord en charge" });
    }
    if (!['ouvert', 'en cours'].includes(ticket.statut)) {
      return res.status(403).json({ message: 'Seuls le responsable ou le demandeur peuvent agir sur un ticket résolu' });
    }
  }

  // Les changements dans la base
  if (nouveau === 'résolu') {
    if (!solution || !solution.trim()) {
      return res.status(400).json({ message: 'Une solution écrite est obligatoire pour résoudre un ticket' });
    }
    await pool.query('UPDATE tickets SET statut = ?, solution = ?, resolu_le = NOW() WHERE id = ?', [nouveau, solution.trim(), id]);
  } else if (nouveau === 'en cours' && ticket.statut === 'résolu') {
    await pool.query('UPDATE tickets SET statut = ?, resolu_le = NULL WHERE id = ?', [nouveau, id]);
  } else {
    await pool.query('UPDATE tickets SET statut = ? WHERE id = ?', [nouveau, id]);
  }
  await journaliser(id, u.id, 'changement de statut', ticket.statut, nouveau);
  res.json(await lireTicket(id));
});

// ---------- ASSIGNER ----------
router.put('/:id/assigner', autoriser('technicien', 'responsable'), async (req, res) => {
  const u = req.utilisateur;
  const id = Number(req.params.id);

  const ticket = await lireTicket(id);
  if (!ticket) return res.status(404).json({ message: 'Ticket introuvable' });
  if (['résolu', 'clôturé'].includes(ticket.statut)) {
    return res.status(400).json({ message: 'Un ticket résolu ou clôturé ne peut plus être assigné' });
  }

  let technicienId;
  if (u.role === 'technicien') {
    // « Prendre en charge » : seulement un ticket libre, et seulement pour soi
    if (ticket.technicien_id !== null) return res.status(400).json({ message: 'Ce ticket est déjà assigné' });
    technicienId = u.id;
  } else {
    // Le responsable choisit le technicien
    technicienId = Number(req.body?.technicien_id);
    const [tech] = await pool.query("SELECT id FROM utilisateurs WHERE id = ? AND role = 'technicien' AND actif = 1", [technicienId]);
    if (!tech[0]) return res.status(400).json({ message: 'Technicien introuvable' });
  }

  await pool.query('UPDATE tickets SET technicien_id = ? WHERE id = ?', [technicienId, id]);
  const maj = await lireTicket(id);
  await journaliser(id, u.id, 'assignation', ticket.technicien ?? 'personne', maj.technicien);
  res.json(maj);
});

// ---------- MODIFIER urgence / catégorie (responsable) ----------
router.put('/:id', autoriser('responsable'), async (req, res) => {
  const id = Number(req.params.id);
  const ticket = await lireTicket(id);
  if (!ticket) return res.status(404).json({ message: 'Ticket introuvable' });

  const urgence = req.body?.urgence ?? ticket.urgence;
  if (!URGENCES.includes(urgence)) return res.status(400).json({ message: 'Urgence invalide' });
  const categorieId = req.body?.categorie_id === undefined ? ticket.categorie_id : (req.body.categorie_id || null);

  if (urgence !== ticket.urgence && ['ouvert', 'en cours'].includes(ticket.statut)) {
    // L'urgence change : le délai change aussi, calculé depuis la création du ticket
    const [sla] = await pool.query('SELECT delai_heures FROM parametres_sla WHERE urgence = ?', [urgence]);
    await pool.query(
      'UPDATE tickets SET urgence = ?, categorie_id = ?, echeance_sla = DATE_ADD(cree_le, INTERVAL ? HOUR) WHERE id = ?',
      [urgence, categorieId, sla[0]?.delai_heures ?? 24, id]
    );
  } else {
    await pool.query('UPDATE tickets SET urgence = ?, categorie_id = ? WHERE id = ?', [urgence, categorieId, id]);
  }
  const maj = await lireTicket(id);
  if (maj.urgence !== ticket.urgence) await journaliser(id, req.utilisateur.id, "changement d'urgence", ticket.urgence, maj.urgence);
  if (maj.categorie_id !== ticket.categorie_id) await journaliser(id, req.utilisateur.id, 'changement de catégorie', ticket.categorie ?? 'aucune', maj.categorie ?? 'aucune');
  res.json(maj);
});

// ---------- HISTORIQUE d'un ticket ----------
router.get('/:id/historique', async (req, res) => {
  const ticket = await lireTicket(Number(req.params.id));
  if (!ticket) return res.status(404).json({ message: 'Ticket introuvable' });
  if (!peutVoir(ticket, req.utilisateur)) return res.status(403).json({ message: 'Vous ne pouvez pas voir ce ticket' });
  const [lignes] = await pool.query(
    `SELECT h.id, h.action, h.ancienne_valeur, h.nouvelle_valeur, h.date, u.nom AS auteur
     FROM historique_tickets h LEFT JOIN utilisateurs u ON u.id = h.utilisateur_id
     WHERE h.ticket_id = ? ORDER BY h.date, h.id`,
    [ticket.id]
  );
  res.json(lignes);
});

// ---------- COMMENTAIRES : lire ----------
router.get('/:id/commentaires', async (req, res) => {
  const ticket = await lireTicket(Number(req.params.id));
  if (!ticket) return res.status(404).json({ message: 'Ticket introuvable' });
  if (!peutVoir(ticket, req.utilisateur)) return res.status(403).json({ message: 'Vous ne pouvez pas voir ce ticket' });
  // L'employé ne voit jamais les notes internes
  const filtre = req.utilisateur.role === 'employé' ? 'AND c.interne = 0' : '';
  const [lignes] = await pool.query(
    `SELECT c.id, c.texte, c.interne, c.cree_le, u.nom AS auteur, u.role
     FROM commentaires c JOIN utilisateurs u ON u.id = c.auteur_id
     WHERE c.ticket_id = ? ${filtre} ORDER BY c.cree_le, c.id`,
    [ticket.id]
  );
  res.json(lignes);
});

// ---------- COMMENTAIRES : écrire ----------
router.post('/:id/commentaires', async (req, res) => {
  const u = req.utilisateur;
  const ticket = await lireTicket(Number(req.params.id));
  if (!ticket) return res.status(404).json({ message: 'Ticket introuvable' });
  if (!peutVoir(ticket, u)) return res.status(403).json({ message: 'Vous ne pouvez pas commenter ce ticket' });
  if (ticket.statut === 'clôturé') return res.status(400).json({ message: 'Ce ticket est clôturé : plus de commentaires' });

  const texte = (req.body?.texte || '').trim();
  if (!texte || texte.length > 1000) {
    return res.status(400).json({ message: 'Le commentaire doit contenir entre 1 et 1000 caractères' });
  }
  const interne = u.role !== 'employé' && !!req.body?.interne; // seuls technicien et responsable
  const [r] = await pool.query(
    'INSERT INTO commentaires (ticket_id, auteur_id, texte, interne) VALUES (?, ?, ?, ?)',
    [ticket.id, u.id, texte, interne ? 1 : 0]
  );
  res.status(201).json({ id: r.insertId });
});

export default router;