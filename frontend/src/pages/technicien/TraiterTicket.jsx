import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import FicheTicket from '../../components/FicheTicket.jsx';
import Commentaires from '../../components/Commentaires.jsx';
import HistoriqueTicket from '../../components/HistoriqueTicket.jsx';

export default function TraiterTicket() {
  const { id } = useParams();
  const { utilisateur } = useAuth();
  const [ticket, setTicket] = useState(null);
  const [solution, setSolution] = useState('');
  const [erreur, setErreur] = useState('');
  const [message, setMessage] = useState('');

  function charger() {
    return api.get(`/tickets/${id}`)
      .then((r) => setTicket(r.data))
      .catch((err) => setErreur(err.response?.data?.message ?? 'Impossible de charger le ticket'));
  }

  useEffect(() => { charger(); }, [id]);

  // Une même fonction pour les trois gestes : on dit seulement quelle route appeler
  async function agir(methode, chemin, donnees, succes) {
    setErreur('');
    setMessage('');
    try {
      await api[methode](`/tickets/${id}/${chemin}`, donnees);
      setMessage(succes);
      await charger();
    } catch (err) {
      setErreur(err.response?.data?.message ?? 'Erreur du serveur');
    }
  }

  if (!ticket) {
    return (
      <div>
        <Link to="/technicien/tickets" className="lien">&larr; Mes tickets</Link>
        {erreur ? <div className="erreur">{erreur}</div> : <p className="discret">Chargement...</p>}
      </div>
    );
  }

  const estLeMien = ticket.technicien_id === utilisateur.id;
  const libre = ticket.technicien_id === null && ticket.statut === 'ouvert';

  return (
    <div>
      <Link to="/technicien/tickets" className="lien">&larr; Mes tickets</Link>
      <FicheTicket ticket={ticket} />
      {message && <div className="succes">{message}</div>}
      {erreur && <div className="erreur" role="alert">{erreur}</div>}

      {libre && (
        <div className="carte">
          <p>Ce ticket n'est assigné à personne.</p>
          <button className="bouton bouton-auto" onClick={() => agir('put', 'assigner', {}, 'Ticket pris en charge')}>
            Prendre en charge
          </button>
        </div>
      )}

      {estLeMien && ticket.statut === 'ouvert' && (
        <div className="carte">
          <p>Ce ticket est à vous. Commencez-vous le travail ?</p>
          <button className="bouton bouton-auto" onClick={() => agir('put', 'statut', { statut: 'en cours' }, 'Le ticket est en cours')}>
            Passer en cours
          </button>
        </div>
      )}

      {estLeMien && ticket.statut === 'en cours' && (
        <div className="carte">
          <label className="champ">
            Solution appliquée (obligatoire pour résoudre)
            <textarea value={solution} onChange={(e) => setSolution(e.target.value)} />
          </label>
          <button
            className="bouton bouton-auto"
            onClick={() => agir('put', 'statut', { statut: 'résolu', solution }, 'Ticket résolu : le demandeur doit confirmer')}
          >
            Marquer résolu
          </button>
        </div>
      )}

      {ticket.technicien_id && !estLeMien && (
        <p className="discret">Ce ticket est assigné à {ticket.technicien}.</p>
      )}
    <Commentaires ticket={ticket} />
    <HistoriqueTicket ticket={ticket} />
      </div>
  );
}