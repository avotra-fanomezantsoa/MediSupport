import { useEffect, useState } from 'react';
import api from '../../../api/client.js';

const VIDE = { id: null, nom: '', telephone: '', email: '', delai_livraison_jours: 3, actif: true };

export default function Fournisseurs() {
  const [liste, setListe] = useState([]);
  const [form, setForm] = useState(null);
  const [message, setMessage] = useState('');
  const [erreur, setErreur] = useState('');

  const charger = () => api.get('/fournisseurs').then((r) => setListe(r.data));

  useEffect(() => { charger().catch(() => setErreur('Impossible de charger les fournisseurs')); }, []);

  function changer(champ, valeur) {
    setForm({ ...form, [champ]: valeur });
  }

  async function enregistrer(e) {
    e.preventDefault();
    setErreur('');
    setMessage('');
    const donnees = { ...form, delai_livraison_jours: Number(form.delai_livraison_jours) };
    try {
      if (form.id) await api.put(`/fournisseurs/${form.id}`, donnees);
      else await api.post('/fournisseurs', donnees);
      setMessage(form.id ? 'Fournisseur modifié' : 'Fournisseur créé');
      setForm(null);
      await charger();
    } catch (err) {
      setErreur(err.response?.data?.message ?? 'Erreur du serveur');
    }
  }

  return (
    <div>
      <div className="entete-page">
        <span className="discret">{liste.length} fournisseurs</span>
        <button className="bouton bouton-auto" onClick={() => setForm({ ...VIDE })}>Nouveau fournisseur</button>
      </div>
      {message && <div className="succes">{message}</div>}
      {erreur && <div className="erreur" role="alert">{erreur}</div>}

      {form && (
        <form className="carte-formulaire" onSubmit={enregistrer}>
          <h2>{form.id ? 'Modifier un fournisseur' : 'Nouveau fournisseur'}</h2>
          <div className="grille-champs">
            <label className="champ">Nom
              <input value={form.nom} onChange={(e) => changer('nom', e.target.value)} required />
            </label>
            <label className="champ">Téléphone
              <input value={form.telephone ?? ''} onChange={(e) => changer('telephone', e.target.value)} />
            </label>
            <label className="champ">Email
              <input type="email" value={form.email ?? ''} onChange={(e) => changer('email', e.target.value)} />
            </label>
            <label className="champ">Délai de livraison (jours)
              <input type="number" min="0" max="90" value={form.delai_livraison_jours} onChange={(e) => changer('delai_livraison_jours', e.target.value)} required />
            </label>
            {form.id && (
              <label className="case">
                <input type="checkbox" checked={!!form.actif} onChange={(e) => changer('actif', e.target.checked)} />
                Fournisseur actif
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
            <tr><th>Nom</th><th>Téléphone</th><th>Email</th><th>Délai</th><th>Produits</th><th>État</th><th></th></tr>
          </thead>
          <tbody>
            {liste.map((f) => (
              <tr key={f.id}>
                <td>{f.nom}</td>
                <td>{f.telephone ?? '-'}</td>
                <td>{f.email ?? '-'}</td>
                <td>{f.delai_livraison_jours} j</td>
                <td>{f.nb_produits}</td>
                <td><span className={f.actif ? 'badge ok' : 'badge off'}>{f.actif ? 'Actif' : 'Désactivé'}</span></td>
                <td><button className="bouton-petit" onClick={() => setForm({ ...f })}>Modifier</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}