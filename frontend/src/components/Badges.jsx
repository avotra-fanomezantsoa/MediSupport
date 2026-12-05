const CLASSES_STATUT = { 'ouvert': 'b-ouvert', 'en cours': 'b-cours', 'résolu': 'b-resolu', 'clôturé': 'b-cloture' };
const CLASSES_URGENCE = { faible: 'b-faible', normale: 'b-normale', urgente: 'b-urgente' };

export function BadgeStatut({ statut }) {
  return <span className={`badge ${CLASSES_STATUT[statut]}`}>{statut}</span>;
}

export function BadgeUrgence({ urgence }) {
  return <span className={`badge ${CLASSES_URGENCE[urgence]}`}>{urgence}</span>;
}