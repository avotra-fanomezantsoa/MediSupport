import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client.js';
import { BadgeStatut, BadgeUrgence } from '../../components/Badges.jsx';
import { texteDelai } from '../../lib/format.js';

const LIMITE = 10;

export default function MesTickets() {
  const [tickets, setTickets] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statut, setStatut] = useState('actifs'); // par défaut : ceux qui restent à traiter
  const [urgence, setUrgence] = useState('');
  const [service, setService] = useState('');
  const [services, setServices] = useState([]);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    api.get('/references/services').then((r) => setServices(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    const params = { tri: 'urgence', page, limite: LIMITE };
    if (statut === 'actifs') params.actifs = 1;
    else if (statut) params.statut = statut;
    if (urgence) params.urgence = urgence;
    if (service) params.service_id = service;
    api.get('/tickets', { params })
      .then((r) => { setTickets(r.data.tickets); setTotal(r.data.total); setErreur(''); })
      .catch(() => setErreur('Impossible de charger vos tickets'));
  }, [statut, urgence, service, page]);

  const pages = Math.max(1, Math.ceil(total / LIMITE));

  // Chaque filtre change : on revient à la page 1
  function filtrer(setter) {
    return (e) => { setter(e.target.value); setPage(1); };
  }

  return (
    <div>
      <h1>Mes tickets</h1>
      <div className="barre-filtres">
        <select value={statut} onChange={filtrer(setStatut)}>
          <option value="actifs">À traiter (ouverts et en cours)</option>
          <option value="">Tous les statuts</option>
          <option value="résolu">Résolus</option>
          <option value="clôturé">Clôturés</option>
        </select>
        <select value={urgence} onChange={filtrer(setUrgence)}>
          <option value="">Toutes les urgences</option>
          <option>urgente</option>
          <option>normale</option>
          <option>faible</option>
        </select>
        <select value={service} onChange={filtrer(setService)}>
          <option value="">Tous les services</option>
          {services.map((s) => <option key={s.id} value={s.id}>{s.nom}</option>)}
        </select>
      </div>
      {erreur && <div className="erreur">{erreur}</div>}
      <div className="defilement">
        <table className="tableau">
          <thead>
            <tr><th>N°</th><th>Titre</th><th>Service</th><th>Urgence</th><th>Délai</th><th>Statut</th><th>Demandeur</th></tr>
          </thead>
          <tbody>
            {tickets.map((t) => (
              <tr key={t.id}>
                <td>#{t.id}</td>
                <td><Link to={`/technicien/tickets/${t.id}`} className="lien">{t.titre}</Link></td>
                <td>{t.service ?? '-'}</td>
                <td><BadgeUrgence urgence={t.urgence} /></td>
                <td className={t.en_retard === 1 ? 'texte-retard' : ''}>{texteDelai(t)}</td>
                <td><BadgeStatut statut={t.statut} /></td>
                <td>{t.demandeur ?? 'Système'}</td>
              </tr>
            ))}
            {tickets.length === 0 && <tr><td colSpan="7" className="discret">Aucun ticket</td></tr>}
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