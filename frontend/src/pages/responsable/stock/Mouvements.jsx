import { useEffect, useState } from 'react';
import api from '../../../api/client.js';
import FormulaireMouvement from '../../../components/FormulaireMouvement.jsx';
import Pagination from '../../../components/Pagination.jsx';
import { formaterDate } from '../../../lib/format.js';

const LIMITE = 20;

export default function Mouvements() {
  const [liste, setListe] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [produits, setProduits] = useState([]);
  const [filtres, setFiltres] = useState({ produit_id: '', type: '' });
  const [formulaire, setFormulaire] = useState(null); // 'entrée', 'sortie' ou null
  const [version, setVersion] = useState(0);          // augmente après chaque ajout, pour recharger
  const [message, setMessage] = useState('');
  const [alerte, setAlerte] = useState('');
  const [erreur, setErreur] = useState('');

  useEffect(() => { api.get('/produits').then((r) => setProduits(r.data)).catch(() => {}); }, [version]);

  useEffect(() => {
    api.get('/mouvements', { params: { page, limite: LIMITE, produit_id: filtres.produit_id || undefined, type: filtres.type || undefined } })
      .then((r) => { setListe(r.data.mouvements); setTotal(r.data.total); setErreur(''); })
      .catch(() => setErreur("Impossible de charger l'historique"));
  }, [filtres, page, version]);

  function filtrer(champ, valeur) {
    setFiltres({ ...filtres, [champ]: valeur });
    setPage(1);
  }

  function termine(data) {
    setMessage(data.ajoute
      ? `Entrée enregistrée : +${data.ajoute} « ${data.produit} ». Stock : ${data.stock}`
      : `Sortie enregistrée : -${data.retire} « ${data.produit} ». Stock : ${data.stock}`);
    setAlerte(data.ticket_reappro
      ? `Stock bas : le ticket de réapprovisionnement n°${data.ticket_reappro} a été créé automatiquement.`
      : data.sous_seuil ? `Le stock de « ${data.produit} » est sous le seuil d'alerte (${data.seuil_alerte}) : un ticket de réapprovisionnement existe déjà.` : '');
    setFormulaire(null);
    setPage(1);
    setVersion((v) => v + 1);
  }

  return (
    <div>
      <div className="entete-page">
        <div className="barre-filtres">
          <select value={filtres.produit_id} onChange={(e) => filtrer('produit_id', e.target.value)}>
            <option value="">Tous les produits</option>
            {produits.map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}
          </select>
          <select value={filtres.type} onChange={(e) => filtrer('type', e.target.value)}>
            <option value="">Tous les types</option>
            <option>entrée</option><option>sortie</option><option>correction</option>
          </select>
        </div>
        <div className="actions">
          <button className="bouton bouton-auto" onClick={() => setFormulaire('entrée')}>Nouvelle entrée</button>
          <button className="bouton bouton-auto" onClick={() => setFormulaire('sortie')}>Nouvelle sortie</button>
        </div>
      </div>
      {message && <div className="succes">{message}</div>}
      {alerte && <div className="erreur">{alerte}</div>}
      {erreur && <div className="erreur" role="alert">{erreur}</div>}
      {formulaire && (
        <FormulaireMouvement type={formulaire} produits={produits} onFait={termine} onAnnuler={() => setFormulaire(null)} />
      )}
      <div className="defilement">
        <table className="tableau">
          <thead>
            <tr><th>Date</th><th>Produit</th><th>Type</th><th>Quantité</th><th>Lot</th><th>Service</th><th>Ticket</th><th>Motif</th><th>Par</th></tr>
          </thead>
          <tbody>
            {liste.map((m) => (
              <tr key={m.id}>
                <td>{formaterDate(m.date)}</td>
                <td>{m.produit}</td>
                <td>{m.type}</td>
                <td><strong>{m.type === 'sortie' ? '-' : m.quantite > 0 ? '+' : ''}{m.quantite}</strong></td>
                <td>#{m.lot_id}</td>
                <td>{m.service ?? '-'}</td>
                <td>{m.ticket_id ? `#${m.ticket_id}` : '-'}</td>
                <td>{m.motif ?? '-'}</td>
                <td>{m.auteur ?? 'Système'}</td>
              </tr>
            ))}
            {liste.length === 0 && <tr><td colSpan="9" className="discret">Aucun mouvement</td></tr>}
          </tbody>
        </table>
      </div>
      <Pagination page={page} total={total} limite={LIMITE} onChange={setPage} nom="mouvements" />
    </div>
  );
}