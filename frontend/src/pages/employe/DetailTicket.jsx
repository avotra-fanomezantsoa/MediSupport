import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/client.js';
import { BadgeStatut, BadgeUrgence } from '../../components/Badges.jsx';
import { formaterDate, formaterDuree } from '../../lib/format.js';
import Commentaires from '../../components/Commentaires.jsx';
import HistoriqueTicket from '../../components/HistoriqueTicket.jsx';

export default function DetailTicket() {
  const { id } = useParams(); // le numéro lu dans l'adresse
  const [ticket, setTicket] = useState(null);
  const [erreur, setErreur] = useState('');
  const [message, setMessage] = useState('');

  function charger() {
    return api.get(`/tickets/${id}`)
      .then((r) => setTicket(r.data))
      .catch((err) => setErreur(err.response?.data?.message ?? 'Impossible de charger le ticket'));
  }

  useEffect(() => { charger(); }, [id]);

  // Confirmer (clôturé) ou rouvrir (en cours) un ticket résolu
  async function changerStatut(nouveau) {
    setErreur('');
    setMessage('');
    try {
      await api.put(`/tickets/${id}/statut`, { statut: nouveau });
      setMessage(nouveau === 'clôturé' ? 'Résolution confirmée : le ticket est clôturé' : 'Le ticket est rouvert');
      await charger();
    } catch (err) {
      setErreur(err.response?.data?.message ?? 'Erreur du serveur');
    }
  }

  if (!ticket) {
    return (
      <div>
        <Link to="/employe/mes-tickets" className="lien">&larr; Mes tickets</Link>
        {erreur ? <div className="erreur">{erreur}</div> : <p className="discret">Chargement...</p>}
      </div>
    );
  }

  const enCours = ['ouvert', 'en cours'].includes(ticket.statut);
  let delai = '';
  if (enCours) {
    delai = ticket.minutes_restantes >= 0
      ? `(il reste ${formaterDuree(ticket.minutes_restantes)})`
      : `(en retard de ${formaterDuree(ticket.minutes_restantes)})`;
  } else if (ticket.sla_respecte === 1) delai = '(délai respecté)';
  else if (ticket.sla_respecte === 0) delai = '(délai dépassé)';

  return (
    <div>
      <Link to="/employe/mes-tickets" className="lien">&larr; Mes tickets</Link>
      <h1>#{ticket.id} {ticket.titre}</h1>
      <div className="badges-ligne">
        <BadgeStatut statut={ticket.statut} />
        <BadgeUrgence urgence={ticket.urgence} />
        {ticket.en_retard === 1 && <span className="badge b-retard">En retard</span>}
      </div>
      {message && <div className="succes">{message}</div>}
      {erreur && <div className="erreur" role="alert">{erreur}</div>}

      <div className="carte">
        <p>{ticket.description}</p>
        <dl className="faits">
          <dt>Service</dt><dd>{ticket.service ?? '-'}</dd>
          <dt>Catégorie</dt><dd>{ticket.categorie ?? '-'}</dd>
          <dt>Créé le</dt><dd>{formaterDate(ticket.cree_le)}</dd>
          <dt>Échéance</dt><dd>{formaterDate(ticket.echeance_sla)} {delai}</dd>
          <dt>Technicien</dt><dd>{ticket.technicien ?? 'Non assigné'}</dd>
          {ticket.resolu_le && (<><dt>Résolu le</dt><dd>{formaterDate(ticket.resolu_le)}</dd></>)}
        </dl>
        {ticket.solution && (
          <div className="solution"><strong>Solution</strong><p>{ticket.solution}</p></div>
        )}
      </div>

      {ticket.statut === 'résolu' && (
        <div className="carte">
          <p>Le technicien a résolu ce ticket. Le problème est-il réglé ?</p>
          <div className="actions">
            <button className="bouton bouton-auto" onClick={() => changerStatut('clôturé')}>Confirmer la résolution</button>
            <button className="bouton-secondaire" onClick={() => changerStatut('en cours')}>Rouvrir</button>
          </div>
        </div>
      )}
    <Commentaires ticket={ticket} />
    <HistoriqueTicket ticket={ticket} />
    </div>
  );
}