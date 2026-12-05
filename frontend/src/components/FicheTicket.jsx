import { BadgeStatut, BadgeUrgence } from './Badges.jsx';
import { formaterDate, texteDelai } from '../lib/format.js';

export default function FicheTicket({ ticket }) {
  const delai = texteDelai(ticket);
  return (
    <>
      <h1>#{ticket.id} {ticket.titre}</h1>
      <div className="badges-ligne">
        <BadgeStatut statut={ticket.statut} />
        <BadgeUrgence urgence={ticket.urgence} />
        {ticket.en_retard === 1 && <span className="badge b-retard">En retard</span>}
      </div>
      <div className="carte">
        <p>{ticket.description}</p>
        <dl className="faits">
          <dt>Demandeur</dt><dd>{ticket.demandeur ?? 'Système (automatique)'}</dd>
          <dt>Service</dt><dd>{ticket.service ?? '-'}</dd>
          <dt>Catégorie</dt><dd>{ticket.categorie ?? '-'}</dd>
          {ticket.produit && (<><dt>Produit</dt><dd>{ticket.produit}</dd></>)}
          <dt>Créé le</dt><dd>{formaterDate(ticket.cree_le)}</dd>
          <dt>Échéance</dt><dd>{formaterDate(ticket.echeance_sla)} {delai && `(${delai})`}</dd>
          <dt>Technicien</dt><dd>{ticket.technicien ?? 'Non assigné'}</dd>
          {ticket.resolu_le && (<><dt>Résolu le</dt><dd>{formaterDate(ticket.resolu_le)}</dd></>)}
        </dl>
        {ticket.solution && <div className="solution"><strong>Solution</strong><p>{ticket.solution}</p></div>}
      </div>
    </>
  );
}