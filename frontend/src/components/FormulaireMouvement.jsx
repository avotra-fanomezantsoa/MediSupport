import { useEffect, useState } from 'react';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function FormulaireMouvement({ type, produits, produitId, onFait, onAnnuler }) {
  const { utilisateur } = useAuth();
  const estTech = utilisateur.role === 'technicien';
  const entree = type === 'entrée';
  const [form, setForm] = useState({
    produit_id: produitId ?? '', quantite: 1, motif: '', date_reception: '', date_peremption: '', ticket_id: '', service_id: '',
  });
  const [tickets, setTickets] = useState([]);
  const [services, setServices] = useState([]);
  const [erreur, setErreur] = useState('');

  // Pour une sortie : la liste des tickets actifs (les miens pour un technicien) et des services
  useEffect(() => {
    if (entree) return;
    api.get('/tickets', { params: { actifs: 1, limite: 100, tri: 'urgence' } }).then((r) => setTickets(r.data.tickets)).catch(() => {});
    api.get('/references/services').then((r) => setServices(r.data)).catch(() => {});
  }, [entree]);

  const changer = (champ, valeur) => setForm((f) => ({ ...f, [champ]: valeur }));

  async function envoyer(e) {
    e.preventDefault();
    setErreur('');
    const corps = entree
      ? { produit_id: Number(form.produit_id), quantite: Number(form.quantite), date_reception: form.date_reception || null, date_peremption: form.date_peremption || null }
      : { produit_id: Number(form.produit_id), quantite: Number(form.quantite), motif: form.motif, ticket_id: form.ticket_id ? Number(form.ticket_id) : null, service_id: form.service_id ? Number(form.service_id) : null };
    try {
      const { data } = await api.post(entree ? '/mouvements/entree' : '/mouvements/sortie', corps);
      onFait(data);
    } catch (err) {
      setErreur(err.response?.data?.message ?? 'Erreur du serveur');
    }
  }

  return (
    <form className="carte-formulaire" onSubmit={envoyer}>
      <h2>{entree ? 'Enregistrer une entrée (livraison)' : 'Enregistrer une sortie (consommation)'}</h2>
      {erreur && <div className="erreur" role="alert">{erreur}</div>}
      <div className="grille-champs">
        <label className="champ">Produit
          <select value={form.produit_id} onChange={(e) => changer('produit_id', e.target.value)} disabled={!!produitId} required>
            <option value="">(choisir)</option>
            {produits.filter((p) => p.actif).map((p) => <option key={p.id} value={p.id}>{p.nom} ({p.unite})</option>)}
          </select>
        </label>
        <label className="champ">Quantité
          <input type="number" min="1" value={form.quantite} onChange={(e) => changer('quantite', e.target.value)} required />
        </label>
        {entree ? (
          <>
            <label className="champ">Date de réception (aujourd'hui par défaut)
              <input type="date" value={form.date_reception} onChange={(e) => changer('date_reception', e.target.value)} />
            </label>
            <label className="champ">Date de péremption (si le produit périme)
              <input type="date" value={form.date_peremption} onChange={(e) => changer('date_peremption', e.target.value)} />
            </label>
          </>
        ) : (
          <>
            <label className="champ">Ticket concerné {estTech ? '(obligatoire)' : '(facultatif)'}
              <select value={form.ticket_id} onChange={(e) => changer('ticket_id', e.target.value)} required={estTech}>
                <option value="">(aucun)</option>
                {tickets.map((t) => <option key={t.id} value={t.id}>#{t.id} {t.titre}</option>)}
              </select>
            </label>
            {!estTech && !form.ticket_id && (
              <label className="champ">Service qui consomme
                <select value={form.service_id} onChange={(e) => changer('service_id', e.target.value)}>
                  <option value="">(aucun)</option>
                  {services.map((s) => <option key={s.id} value={s.id}>{s.nom}</option>)}
                </select>
              </label>
            )}
            <label className="champ">Motif
              <input value={form.motif} onChange={(e) => changer('motif', e.target.value)} placeholder="Consommation du service" />
            </label>
          </>
        )}
      </div>
      <div className="actions">
        <button className="bouton bouton-auto">Enregistrer</button>
        <button type="button" className="bouton-secondaire" onClick={onAnnuler}>Annuler</button>
      </div>
    </form>
  );
}