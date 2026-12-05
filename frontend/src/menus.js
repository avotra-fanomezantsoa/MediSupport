export const MENUS = {
  'employé': [
    { chemin: '/employe', titre: 'Accueil' },
    { chemin: '/employe/nouveau-ticket', titre: 'Nouveau ticket' },
    { chemin: '/employe/mes-tickets', titre: 'Mes tickets' },
    { chemin: '/employe/assistant', titre: 'Assistant' },
    { chemin: '/employe/tickets/:id', titre: 'Détail du ticket', masque: true },
  ],
  technicien: [
    { chemin: '/technicien', titre: 'Accueil' },
    { chemin: '/technicien/tickets', titre: 'Mes tickets' },
    { chemin: '/technicien/stock', titre: 'Stock' },
    { chemin: '/technicien/historique', titre: 'Historique' },
    { chemin: '/technicien/assistant', titre: 'Assistant' },
    { chemin: '/technicien/tickets/:id', titre: 'Traitement du ticket', masque: true },
  ],
  responsable: [
    { chemin: '/responsable', titre: 'Tableau de bord' },
    { chemin: '/responsable/tickets', titre: 'Tickets' },
    { chemin: '/responsable/stock', titre: 'Stock' },
    { chemin: '/responsable/previsions', titre: 'Prévisions' },
    { chemin: '/responsable/alertes', titre: 'Alertes' },
    { chemin: '/responsable/connaissances', titre: 'Base de connaissances' },
    { chemin: '/responsable/utilisateurs', titre: 'Utilisateurs' },
    { chemin: '/responsable/parametres', titre: 'Paramètres' },
    { chemin: '/responsable/tickets/:id', titre: 'Gestion du ticket', masque: true },
  ],
};

export function accueilDuRole(role) {
  return MENUS[role]?.[0].chemin ?? '/login';
}