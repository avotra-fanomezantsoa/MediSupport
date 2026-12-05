import { useEffect, useState } from 'react';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formaterDate } from '../lib/format.js';

export default function Commentaires({ ticket }) {
  const { utilisateur } = useAuth();
  const [liste, setListe] = useState([]);
  const [texte, setTexte] = useState('');
  const [interne, setInterne] = useState(false);
  const [erreur, setErreur] = useState('');
  const peutInterne = utilisateur.role !== 'employé';
  const clos = ticket.statut === 'clôturé';

  function charger() {
    return api.get(`/tickets/${ticket.id}/commentaires`).then((r) => setListe(r.data)).catch(() => {});
  }

  useEffect(() => { charger(); }, [ticket.id]);

  async function envoyer(e) {
    e.preventDefault();
    setErreur('');
    try {
      await api.post(`/tickets/${ticket.id}/commentaires`, { texte, interne });
      setTexte('');
      setInterne(false);
      await charger();
    } catch (err) {
      setErreur(err.response?.data?.message ?? 'Erreur du serveur');
    }
  }

  return (
    <div className="carte">
      <h2>Commentaires</h2>
      {liste.map((c) => (
        <div key={c.id} className="commentaire">
          <div className="discret">
            <strong>{c.auteur}</strong> · {formaterDate(c.cree_le)}{' '}
            {c.interne === 1 && <span className="badge b-interne">Note interne</span>}
          </div>
          <p>{c.texte}</p>
        </div>
      ))}
      {liste.length === 0 && <p className="discret">Aucun commentaire</p>}
      {clos ? (
        <p className="discret">Ce ticket est clôturé : il n'accepte plus de commentaires.</p>
      ) : (
        <form onSubmit={envoyer}>
          {erreur && <div className="erreur">{erreur}</div>}
          <label className="champ">
            Ajouter un commentaire
            <textarea value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={1000} required />
          </label>
          {peutInterne && (
            <label className="case">
              <input type="checkbox" checked={interne} onChange={(e) => setInterne(e.target.checked)} />
              Note interne (invisible pour l'employé)
            </label>
          )}
          <button className="bouton bouton-auto">Envoyer</button>
        </form>
      )}
    </div>
  );
}