import { useEffect, useState } from 'react';
import api from '../../../api/client.js';
import { formaterJour } from '../../../lib/format.js';

const VIDE = { id: null, nom: '', unite: '', seuil_alerte: 0, fournisseur_id: '', actif: true };

export default function Produits() {
  const [liste, setListe] = useState([]);
  const [fournisseurs, setFournisseurs] = useState([]);
  const [form, setForm] = useState(null);
  const [seuilSeulement, setSeuilSeulement] = useState(false);
  const [message, setMessage] = useState('');
  const [erreur, setErreur] = useState('');

  async function charger() {
    const [p, f] = await Promise.all([api.get('/produits'), api.get('/fournisseurs')]);
    setListe(p.data);
    setFournisseurs(f.data.filter((x) => x.actif));
  }

  useEffect(() => { charger().catch(() => setErreur('Impossible de charger les produits')); }, []);

  function changer(champ, valeur) {
    setForm({ ...form, [champ]: valeur });
  }

  async function enregistrer(e) {
    e.preventDefault();
    setErreur('');
    setMessage('');
    const donnees = { ...form, seuil_alerte: Number(form.seuil_alerte), fournisseur_id: form.fournisseur_id || null };
    try {
      if (form.id) await api.put(`/produits/${form.id}`, donnees);
      else await api.post('/produits', donnees);
      setMessage(form.id ? 'Produit modifié' : 'Produit créé');
      setForm(null);
      await charger();
    } catch (err) {
      setErreur(err.response?.data?.message ?? 'Erreur du serveur');
    }
  }

  const affiches = seuilSeulement ? liste.filter((p) => p.sous_seuil) : liste;

  return (
    <div>
      <div className="entete-page">
        <label className="case">
          <input type="checkbox" checked={seuilSeulement} onChange={(e) => setSeuilSeulement(e.target.checked)} />
          Sous le seuil d'alerte seulement
        </label>
        <button className="bouton bouton-auto" onClick={() => setForm({ ...VIDE })}>Nouveau produit</button>
      </div>
      {message && <div className="succes">{message}</div>}
      {erreur && <div className="erreur" role="alert">{erreur}</div>}

      {form && (
        <form className="carte-formulaire" onSubmit={enregistrer}>
          <h2>{form.id ? 'Modifier un produit' : 'Nouveau produit'}</h2>
          <div className="grille-champs">
            <label className="champ">Nom
              <input value={form.nom} onChange={(e) => changer('nom', e.target.value)} required />
            </label>
            <label className="champ">Unité
              <input value={form.unite} onChange={(e) => changer('unite', e.target.value)} placeholder="boîte de 100" required />
            </label>
            <label className="champ">Seuil d'alerte
              <input type="number" min="0" value={form.seuil_alerte} onChange={(e) => changer('seuil_alerte', e.target.value)} required />
            </label>
            <label className="champ">Fournisseur
              <select value={form.fournisseur_id ?? ''} onChange={(e) => changer('fournisseur_id', e.target.value)}>
                <option value="">(aucun)</option>
                {fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
              </select>
            </label>
            {form.id && (
              <label className="case">
                <input type="checkbox" checked={!!form.actif} onChange={(e) => changer('actif', e.target.checked)} />
                Produit actif
              </label>
            )}
          </div>
          <div className="actions">
            <button className="bouton bouton-auto">Enregistrer</button>
            <button type="button" className="bouton-secondaire" onClick={() => setForm(null)}>Annuler</button>
          </div>
        </form>
      )}

      <div className="defilement">
        <table className="tableau">
          <thead>
            <tr><th>Produit</th><th>Unité</th><th>Stock</th><th>Seuil</th><th>Fournisseur</th><th>Prochaine péremption</th><th>État</th><th></th></tr>
          </thead>
          <tbody>
            {affiches.map((p) => (
              <tr key={p.id}>
                <td>{p.nom}</td>
                <td>{p.unite}</td>
                <td>
                  <strong className={p.sous_seuil ? 'texte-retard' : ''}>{p.stock}</strong>{' '}
                  {p.sous_seuil && <span className="badge off">Sous le seuil</span>}
                </td>
                <td>{p.seuil_alerte}</td>
                <td>{p.fournisseur ?? '-'}</td>
                <td>{formaterJour(p.prochaine_peremption)}</td>
                <td><span className={p.actif ? 'badge ok' : 'badge off'}>{p.actif ? 'Actif' : 'Désactivé'}</span></td>
                <td><button className="bouton-petit" onClick={() => setForm({ ...p })}>Modifier</button></td>
              </tr>
            ))}
            {affiches.length === 0 && <tr><td colSpan="8" className="discret">Aucun produit</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}