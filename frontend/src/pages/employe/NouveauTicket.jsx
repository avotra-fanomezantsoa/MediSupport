import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';

export default function NouveauTicket() {
  const { utilisateur } = useAuth();
  const navigate = useNavigate();
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState({ titre: '', description: '', service_id: '', categorie_id: '', urgence: 'normale' });
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  // À l'ouverture : charger les listes, et présélectionner le service de l'employé
  useEffect(() => {
    Promise.all([api.get('/references/services'), api.get('/references/categories')])
      .then(([s, c]) => {
        setServices(s.data);
        setCategories(c.data);
        const monService = s.data.find((x) => x.nom === utilisateur.service);
        if (monService) setForm((f) => ({ ...f, service_id: monService.id }));
      })
      .catch(() => setErreur('Impossible de charger les listes'));
  }, [utilisateur.service]);

  function changer(champ, valeur) {
    setForm((f) => ({ ...f, [champ]: valeur }));
  }

  async function envoyer(e) {
    e.preventDefault();
    setErreur('');
    setEnvoi(true);
    try {
      const { data } = await api.post('/tickets', {
        ...form,
        service_id: form.service_id || null,
        categorie_id: form.categorie_id || null,
      });
      navigate(`/employe/tickets/${data.id}`); // on affiche le ticket qu'on vient de créer
    } catch (err) {
      setErreur(err.response?.data?.message ?? 'Erreur du serveur');
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <div>
      <h1>Nouveau ticket</h1>
      {erreur && <div className="erreur" role="alert">{erreur}</div>}
      <form className="carte-formulaire" onSubmit={envoyer}>
        <label className="champ">
          Titre
          <input value={form.titre} onChange={(e) => changer('titre', e.target.value)} minLength={5} maxLength={100} required />
        </label>
        <label className="champ">
          Description
          <textarea value={form.description} onChange={(e) => changer('description', e.target.value)} required />
        </label>
        <div className="grille-champs">
          <label className="champ">
            Service concerné
            <select value={form.service_id} onChange={(e) => changer('service_id', e.target.value)}>
              <option value="">(aucun)</option>
              {services.map((s) => <option key={s.id} value={s.id}>{s.nom}</option>)}
            </select>
          </label>
          <label className="champ">
            Catégorie
            <select value={form.categorie_id} onChange={(e) => changer('categorie_id', e.target.value)}>
              <option value="">(je ne sais pas)</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
            </select>
          </label>
          <label className="champ">
            Urgence
            <select value={form.urgence} onChange={(e) => changer('urgence', e.target.value)}>
              <option>faible</option>
              <option>normale</option>
              <option>urgente</option>
            </select>
          </label>
        </div>
        <p className="discret">Urgente : le problème bloque les soins (traité en 2 h). Normale : 24 h. Faible : 72 h.</p>
        <div className="actions">
          <button className="bouton bouton-auto" disabled={envoi}>Envoyer le ticket</button>
        </div>
      </form>
    </div>
  );
}