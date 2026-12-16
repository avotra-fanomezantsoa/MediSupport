import { Fragment, useEffect, useState } from 'react';
import api from '../../api/client.js';
import FormulaireMouvement from '../../components/FormulaireMouvement.jsx';
import Lots from '../../components/Lots.jsx';
import { formaterJour } from '../../lib/format.js';

export default function Stock() {
  const [produits, setProduits] = useState([]);
  const [recherche, setRecherche] = useState('');
  const [ouvert, setOuvert] = useState(null); // { id, mode: 'lots' ou 'sortie' }
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState('');
  const [alerte, setAlerte] = useState('');
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    api.get('/produits').then((r) => setProduits(r.data)).catch(() => setErreur('Impossible de charger le stock'));
  }, [version]);

  function termine(data) {
    setMessage(`Sortie enregistrée : -${data.retire} « ${data.produit} ». Stock restant : ${data.stock}`);
    setAlerte(data.ticket_reappro
      ? `Stock bas : le ticket de réapprovisionnement n°${data.ticket_reappro} a été créé automatiquement.`
      : data.sous_seuil ? `Le stock de « ${data.produit} » est sous le seuil d'alerte : un ticket de réapprovisionnement existe déjà.` : '');
    setOuvert(null);
    setVersion((v) => v + 1);
  }

  function basculer(id, mode) {
    setOuvert(ouvert?.id === id && ouvert.mode === mode ? null : { id, mode });
  }

  const affiches = produits.filter((p) => p.actif && p.nom.toLowerCase().includes(recherche.toLowerCase()));

  return (
    <div>
      <h1>Stock</h1>
      <div className="barre-filtres">
        <input placeholder="Rechercher un produit..." value={recherche} onChange={(e) => setRecherche(e.target.value)} />
      </div>
      {message && <div className="succes">{message}</div>}
      {alerte && <div className="erreur">{alerte}</div>}
      {erreur && <div className="erreur" role="alert">{erreur}</div>}
      <div className="defilement">
        <table className="tableau">
          <thead>
            <tr><th>Produit</th><th>Unité</th><th>Disponible</th><th>Prochaine péremption</th><th></th></tr>
          </thead>
          <tbody>
            {affiches.map((p) => (
              <Fragment key={p.id}>
                <tr>
                  <td>{p.nom}</td>
                  <td>{p.unite}</td>
                  <td>
                    <strong className={p.sous_seuil ? 'texte-retard' : ''}>{p.stock}</strong>{' '}
                    {p.sous_seuil && <span className="badge off">Stock bas</span>}
                  </td>
                  <td>{formaterJour(p.prochaine_peremption)}</td>
                  <td className="actions-ligne">
                    <button className="bouton-petit" onClick={() => basculer(p.id, 'lots')}>Lots</button>
                    <button className="bouton-petit plein" onClick={() => basculer(p.id, 'sortie')}>Sortie</button>
                  </td>
                </tr>
                {ouvert?.id === p.id && (
                  <tr>
                    <td colSpan="5">
                      {ouvert.mode === 'lots' ? (
                        <Lots produitId={p.id} lecture />
                      ) : (
                        <FormulaireMouvement type="sortie" produits={produits} produitId={p.id} onFait={termine} onAnnuler={() => setOuvert(null)} />
                      )}
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
            {affiches.length === 0 && <tr><td colSpan="5" className="discret">Aucun produit</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}