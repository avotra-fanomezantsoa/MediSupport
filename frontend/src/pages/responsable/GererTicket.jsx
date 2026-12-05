import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/client.js';
import FicheTicket from '../../components/FicheTicket.jsx';
import Commentaires from '../../components/Commentaires.jsx';
import HistoriqueTicket from '../../components/HistoriqueTicket.jsx';

export default function GererTicket() {
  const { id } = useParams();
  const [ticket, setTicket] = useState(null);
  const [techniciens, setTechniciens] = useState([]);
  const [categories, setCategories] = useState([]);
  const [choixTech, setChoixTech] = useState('');
  const [urgence, setUrgence] = useState('normale');
  const [categorieId, setCategorieId] = useState('');
  const [erreur, setErreur] = useState('');
  const [message, setMessage] = useState('');

  // Charge le ticket et préremplit les listes avec ses valeurs actuelles
  function charger() {
    return api.get(`/tickets/${id}`)
      .then((r) => {
        setTicket(r.data);
        setUrgence(r.data.urgence);
        setCategorieId(r.data.categorie_id ?? '');
        setChoixTech(r.data.technicien_id ?? '');
      })
      .catch((err) => setErreur(err.response?.data?.message ?? 'Impossible de charger le ticket'));
  }

  useEffect(() => {
    charger();
    Promise.all([api.get('/utilisateurs'), api.get('/references/categories')])
      .then(([u, c]) => {
        setTechniciens(u.data.filter((x) => x.role === 'technicien' && x.actif));
        setCategories(c.data);
      })
      .catch(() => {});
  }, [id]);

  // Une seule fonction pour les trois actions : on lui donne la requête et le message de réussite
  async function agir(requete, succes) {
    try {
      await requete();
      setMessage(succes);
      setErreur('');
      await charger();
    } catch (err) {
      setMessage('');
      setErreur(err.response?.data?.message ?? 'Erreur du serveur');
    }
  }

  if (!ticket) {
    return (
      <div>
        <Link to="/responsable/tickets" className="lien">&larr; Tickets</Link>
        {erreur ? <div className="erreur">{erreur}</div> : <p className="discret">Chargement...</p>}
      </div>
    );
  }

  const actif = ['ouvert', 'en cours'].includes(ticket.statut);

  return (
    <div>
      <Link to="/responsable/tickets" className="lien">&larr; Tickets</Link>
      <FicheTicket ticket={ticket} />
      {message && <div className="succes">{message}</div>}
      {erreur && <div className="erreur" role="alert">{erreur}</div>}

      {actif && (
        <div className="carte">
          <h2>Assigner à un technicien</h2>
          <div className="ligne-formulaire">
            <label className="champ">
              Technicien
              <select value={choixTech} onChange={(e) => setChoixTech(e.target.value)}>
                <option value="">(choisir)</option>
                {techniciens.map((t) => <option key={t.id} value={t.id}>{t.nom}</option>)}
              </select>
            </label>
            <button
              className="bouton bouton-auto"
              disabled={!choixTech}
              onClick={() => agir(() => api.put(`/tickets/${id}/assigner`, { technicien_id: Number(choixTech) }), 'Ticket assigné')}
            >
              Assigner
            </button>
          </div>
        </div>
      )}

      <div className="carte">
        <h2>Urgence et catégorie</h2>
        <div className="ligne-formulaire">
          <label className="champ">
            Urgence
            <select value={urgence} onChange={(e) => setUrgence(e.target.value)}>
              <option>faible</option><option>normale</option><option>urgente</option>
            </select>
          </label>
          <label className="champ">
            Catégorie
            <select value={categorieId} onChange={(e) => setCategorieId(e.target.value)}>
              <option value="">(aucune)</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
            </select>
          </label>
          <button
            className="bouton bouton-auto"
            onClick={() => agir(() => api.put(`/tickets/${id}`, { urgence, categorie_id: categorieId || null }), 'Ticket modifié')}
          >
            Enregistrer
          </button>
        </div>
        {actif && <p className="discret">Changer l'urgence recalcule l'échéance (délai de la nouvelle urgence, compté depuis la création).</p>}
      </div>

      {ticket.statut === 'résolu' && (
        <div className="carte">
          <h2>Clôturer</h2>
          <p>Ce ticket est résolu. Vous pouvez le clôturer sans attendre la confirmation du demandeur.</p>
          <button className="bouton bouton-auto" onClick={() => agir(() => api.put(`/tickets/${id}/statut`, { statut: 'clôturé' }), 'Ticket clôturé')}>
            Clôturer le ticket
          </button>
        </div>
      )}
    <Commentaires ticket={ticket} />
    <HistoriqueTicket ticket={ticket} />
    </div>
  );
}