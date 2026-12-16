import { useEffect, useState } from 'react';
import api from '../api/client.js';
import { formaterJour } from '../lib/format.js';

function Peremption({ lot }) {
  if (!lot.date_peremption) return <span className="discret">Ne périme pas</span>;
  if (lot.perime === 1) return <>{formaterJour(lot.date_peremption)} <span className="badge b-urgente">Périmé</span></>;
  if (lot.jours_avant_peremption <= 30) {
    return <>{formaterJour(lot.date_peremption)} <span className="badge b-normale">dans {lot.jours_avant_peremption} j</span></>;
  }
  return formaterJour(lot.date_peremption);
}

export default function Lots({ produitId, lecture }) {
  const [lots, setLots] = useState([]);
  const [produits, setProduits] = useState([]);
  const [filtre, setFiltre] = useState(produitId ?? '');
  const [tous, setTous] = useState(false);
  const [corr, setCorr] = useState(null); // le lot en cours de correction
  const [message, setMessage] = useState('');
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    if (!produitId) api.get('/produits').then((r) => setProduits(r.data)).catch(() => {});
  }, [produitId]);

  function charger() {
    return api.get('/mouvements/lots', { params: { produit_id: filtre || undefined, tous: tous ? 1 : undefined } })
      .then((r) => setLots(r.data))
      .catch(() => setErreur('Impossible de charger les lots'));
  }

  useEffect(() => { charger(); }, [filtre, tous]);

  async function corriger(e) {
    e.preventDefault();
    setErreur('');
    setMessage('');
    try {
      const { data } = await api.post('/mouvements/correction', {
        lot_id: corr.id, nouvelle_quantite: Number(corr.quantite), motif: corr.motif,
      });
    setMessage(`Lot corrigé. Stock de « ${data.produit} » : ${data.stock}.${data.ticket_reappro ? ` Ticket de réapprovisionnement n°${data.ticket_reappro} créé automatiquement.` : ''}`);
      setCorr(null);
      await charger();
    } catch (err) {
      setErreur(err.response?.data?.message ?? 'Erreur du serveur');
    }
  }

  return (
    <div>
      <div className="barre-filtres">
        {!produitId && (
          <select value={filtre} onChange={(e) => setFiltre(e.target.value)}>
            <option value="">Tous les produits</option>
            {produits.map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}
          </select>
        )}
        <label className="case">
          <input type="checkbox" checked={tous} onChange={(e) => setTous(e.target.checked)} />
          Afficher aussi les lots vides
        </label>
      </div>
      {message && <div className="succes">{message}</div>}
      {erreur && <div className="erreur" role="alert">{erreur}</div>}

      {corr && (
        <form className="carte-formulaire" onSubmit={corriger}>
          <h2>Correction d'inventaire : lot n°{corr.id} ({corr.produit})</h2>
          <div className="grille-champs">
            <label className="champ">Quantité réellement comptée
              <input type="number" min="0" max={corr.quantite_recue} value={corr.quantite} onChange={(e) => setCorr({ ...corr, quantite: e.target.value })} required />
            </label>
            <label className="champ">Motif
              <input value={corr.motif} onChange={(e) => setCorr({ ...corr, motif: e.target.value })} placeholder="Inventaire, casse, péremption..." required />
            </label>
          </div>
          <div className="actions">
            <button className="bouton bouton-auto">Enregistrer la correction</button>
            <button type="button" className="bouton-secondaire" onClick={() => setCorr(null)}>Annuler</button>
          </div>
        </form>
      )}

      <div className="defilement">
        <table className="tableau">
          <thead>
            <tr><th>Lot</th>{!produitId && <th>Produit</th>}<th>Reçu</th><th>Restant</th><th>Reçu le</th><th>Péremption</th>{!lecture && <th></th>}</tr>
          </thead>
          <tbody>
            {lots.map((l) => (
              <tr key={l.id}>
                <td>#{l.id}</td>
                {!produitId && <td>{l.produit}</td>}
                <td>{l.quantite_recue}</td>
                <td><strong>{l.quantite_restante}</strong></td>
                <td>{formaterJour(l.date_reception)}</td>
                <td><Peremption lot={l} /></td>
                {!lecture && (
                  <td><button className="bouton-petit" onClick={() => setCorr({ ...l, quantite: l.quantite_restante, motif: '' })}>Corriger</button></td>
                )}
              </tr>
            ))}
            {lots.length === 0 && <tr><td colSpan="7" className="discret">Aucun lot</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}