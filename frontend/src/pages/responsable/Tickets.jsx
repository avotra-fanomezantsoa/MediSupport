import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../api/client.js';
import { BadgeStatut, BadgeUrgence } from '../../components/Badges.jsx';
import Pagination from '../../components/Pagination.jsx';
import { texteDelai } from '../../lib/format.js';

const LIMITE = 15;

export default function Tickets() {
  const [tickets, setTickets] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [url] = useSearchParams(); // les filtres peuvent venir de l'adresse (clic sur un compteur)
  const [filtres, setFiltres] = useState({
    statut: url.get('statut') ?? '', urgence: '', service_id: '', categorie_id: '', technicien_id: '', retard: url.get('retard') === '1',
  });
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [techniciens, setTechniciens] = useState([]);
  const [erreur, setErreur] = useState('');

  // Les listes des menus déroulants
  useEffect(() => {
    Promise.all([api.get('/references/services'), api.get('/utilisateurs'), api.get('/references/categories')])
      .then(([s, u, c]) => {
        setServices(s.data);
        setTechniciens(u.data.filter((x) => x.role === 'technicien' && x.actif));
        setCategories(c.data);
      })
      .catch(() => {});
  }, []);

  // Les tickets : on n'envoie que les filtres remplis
  useEffect(() => {
    const params = { page, limite: LIMITE };
    for (const [cle, valeur] of Object.entries(filtres)) {
      if (!valeur) continue;
      if (cle === 'statut' && valeur === 'actifs') params.actifs = 1; // « actifs » est un filtre à part côté serveur
      else params[cle] = valeur === true ? 1 : valeur;
    }
    api.get('/tickets', { params })
      .then((r) => { setTickets(r.data.tickets); setTotal(r.data.total); setErreur(''); })
      .catch(() => setErreur('Impossible de charger les tickets'));
  }, [filtres, page]);

  function changer(champ, valeur) {
    setFiltres({ ...filtres, [champ]: valeur });
    setPage(1);
  }

  return (
    <div>
      <h1>Tickets</h1>
      <div className="barre-filtres">
        <select value={filtres.statut} onChange={(e) => changer('statut', e.target.value)}>
          <option value="">Tous les statuts</option>
          <option>ouvert</option><option>en cours</option><option>résolu</option><option>clôturé</option><option value="actifs">Ouverts et en cours</option>
        </select>
        <select value={filtres.urgence} onChange={(e) => changer('urgence', e.target.value)}>
          <option value="">Toutes les urgences</option>
          <option>urgente</option><option>normale</option><option>faible</option>
        </select>
        <select value={filtres.service_id} onChange={(e) => changer('service_id', e.target.value)}>
          <option value="">Tous les services</option>
          {services.map((s) => <option key={s.id} value={s.id}>{s.nom}</option>)}
        </select>
        <select value={filtres.categorie_id} onChange={(e) => changer('categorie_id', e.target.value)}>
          <option value="">Toutes les catégories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
        </select>
        <select value={filtres.technicien_id} onChange={(e) => changer('technicien_id', e.target.value)}>
          <option value="">Tous les techniciens</option>
          {techniciens.map((t) => <option key={t.id} value={t.id}>{t.nom}</option>)}
        </select>
        <label className="case">
          <input type="checkbox" checked={filtres.retard} onChange={(e) => changer('retard', e.target.checked)} />
          En retard seulement
        </label>
      </div>
      {erreur && <div className="erreur">{erreur}</div>}
      <div className="defilement">
        <table className="tableau">
          <thead>
            <tr><th>N°</th><th>Titre</th><th>Service</th><th>Urgence</th><th>Statut</th><th>Technicien</th><th>Délai</th></tr>
          </thead>
          <tbody>
            {tickets.map((t) => (
              <tr key={t.id}>
                <td>#{t.id}</td>
                <td><Link to={`/responsable/tickets/${t.id}`} className="lien">{t.titre}</Link></td>
                <td>{t.service ?? '-'}</td>
                <td><BadgeUrgence urgence={t.urgence} /></td>
                <td><BadgeStatut statut={t.statut} /></td>
                <td>{t.technicien ?? 'Non assigné'}</td>
                <td className={t.en_retard === 1 ? 'texte-retard' : ''}>{texteDelai(t)}</td>
              </tr>
            ))}
            {tickets.length === 0 && <tr><td colSpan="7" className="discret">Aucun ticket</td></tr>}
          </tbody>
        </table>
      </div>
      <Pagination page={page} total={total} limite={LIMITE} onChange={setPage} />
    </div>
  );
}