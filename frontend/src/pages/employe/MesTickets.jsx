import { useEffect, useState } from 'react';
import api from '../../api/client.js';
import { BadgeStatut, BadgeUrgence } from '../../components/Badges.jsx';
import { formaterDate } from '../../lib/format.js';
import { Link } from 'react-router-dom';

const LIMITE = 10;
const STATUTS = ['ouvert', 'en cours', 'résolu', 'clôturé'];

export default function MesTickets() {
  const [tickets, setTickets] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statut, setStatut] = useState('');
  const [saisie, setSaisie] = useState('');       // ce qui est tapé dans la case
  const [recherche, setRecherche] = useState(''); // la recherche réellement appliquée
  const [erreur, setErreur] = useState('');

  // Se relance chaque fois que le statut, la recherche ou la page change
  useEffect(() => {
    api.get('/tickets', { params: { statut: statut || undefined, q: recherche || undefined, page, limite: LIMITE } })
      .then((r) => { setTickets(r.data.tickets); setTotal(r.data.total); setErreur(''); })
      .catch(() => setErreur('Impossible de charger vos tickets'));
  }, [statut, recherche, page]);

  const pages = Math.max(1, Math.ceil(total / LIMITE));

  function chercher(e) {
    e.preventDefault();
    setPage(1);
    setRecherche(saisie.trim());
  }

  function changerStatut(valeur) {
    setStatut(valeur);
    setPage(1);
  }

  return (
    <div>
      <h1>Mes tickets</h1>
      <form className="barre-filtres" onSubmit={chercher}>
        <input placeholder="Rechercher un mot..." value={saisie} onChange={(e) => setSaisie(e.target.value)} />
        <select value={statut} onChange={(e) => changerStatut(e.target.value)}>
          <option value="">Tous les statuts</option>
          {STATUTS.map((s) => <option key={s}>{s}</option>)}
        </select>
        <button className="bouton bouton-auto">Rechercher</button>
      </form>
      {erreur && <div className="erreur">{erreur}</div>}
      <div className="defilement">
        <table className="tableau">
          <thead>
            <tr><th>N°</th><th>Titre</th><th>Urgence</th><th>Créé le</th><th>Statut</th><th>Technicien</th></tr>
          </thead>
          <tbody>
            {tickets.map((t) => (
              <tr key={t.id}>
                <td>#{t.id}</td>
                <td><Link to={`/employe/tickets/${t.id}`} className="lien">{t.titre}</Link>{' '} {t.en_retard === 1 && <span className="badge b-retard">En retard</span>}</td>
                <td><BadgeUrgence urgence={t.urgence} /></td>
                <td>{formaterDate(t.cree_le)}</td>
                <td><BadgeStatut statut={t.statut} /></td>
                <td>{t.technicien ?? 'Non assigné'}</td>
              </tr>
            ))}
            {tickets.length === 0 && <tr><td colSpan="6" className="discret">Aucun ticket trouvé</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="pagination">
        <button className="bouton-petit" disabled={page <= 1} onClick={() => setPage(page - 1)}>Précédent</button>
        <span>Page {page} sur {pages} ({total} tickets)</span>
        <button className="bouton-petit" disabled={page >= pages} onClick={() => setPage(page + 1)}>Suivant</button>
      </div>
    </div>
  );
}