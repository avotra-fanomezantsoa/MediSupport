import { useEffect, useState } from 'react';
import api from '../../api/client.js';

const ROLES = ['employé', 'technicien', 'responsable'];
const VIDE = { id: null, nom: '', email: '', role: 'employé', service_id: '', mot_de_passe: '', actif: true };

export default function Utilisateurs() {
  // La mémoire de la page : ce qu'elle doit se rappeler
  const [liste, setListe] = useState([]);       // les utilisateurs affichés dans le tableau
  const [services, setServices] = useState([]); // pour le menu déroulant
  const [form, setForm] = useState(null);       // le formulaire (null = fermé)
  const [message, setMessage] = useState('');   // message vert de réussite
  const [erreur, setErreur] = useState('');     // message rouge d'erreur

  // Demande au serveur la liste des utilisateurs et des services
  async function charger() {
    const [u, s] = await Promise.all([api.get('/utilisateurs'), api.get('/references/services')]);
    setListe(u.data);
    setServices(s.data);
  }

  // S'exécute une seule fois, à l'ouverture de la page
  useEffect(() => {
    charger().catch(() => setErreur('Impossible de charger les utilisateurs'));
  }, []);

  // Met à jour un champ du formulaire sans toucher aux autres
  function changer(champ, valeur) {
    setForm({ ...form, [champ]: valeur });
  }

  // Création ou modification, selon que le formulaire a déjà un id
  async function enregistrer(e) {
    e.preventDefault();
    setErreur('');
    setMessage('');
    const donnees = { ...form, service_id: form.service_id || null };
    try {
      if (form.id) await api.put(`/utilisateurs/${form.id}`, donnees);
      else await api.post('/utilisateurs', donnees);
      setMessage(form.id ? 'Utilisateur modifié' : 'Utilisateur créé');
      setForm(null);
      await charger(); // on recharge la liste pour voir le changement
    } catch (err) {
      setErreur(err.response?.data?.message ?? 'Erreur du serveur');
    }
  }

  async function reinitialiser(u) {
    const mdp = window.prompt(`Nouveau mot de passe pour ${u.nom} (8 caractères minimum) :`);
    if (!mdp) return;
    setErreur('');
    setMessage('');
    try {
      await api.put(`/utilisateurs/${u.id}/mot-de-passe`, { mot_de_passe: mdp });
      setMessage(`Mot de passe de ${u.nom} modifié`);
    } catch (err) {
      setErreur(err.response?.data?.message ?? 'Erreur du serveur');
    }
  }

  return (
    <div>
      <div className="entete-page">
        <h1>Utilisateurs</h1>
        <button className="bouton bouton-auto" onClick={() => setForm({ ...VIDE })}>
          Nouvel utilisateur
        </button>
      </div>

      {message && <div className="succes">{message}</div>}
      {erreur && <div className="erreur" role="alert">{erreur}</div>}

      {form && (
        <form className="carte-formulaire" onSubmit={enregistrer}>
          <h2>{form.id ? 'Modifier un utilisateur' : 'Nouvel utilisateur'}</h2>
          <div className="grille-champs">
            <label className="champ">
              Nom
              <input value={form.nom} onChange={(e) => changer('nom', e.target.value)} required />
            </label>
            <label className="champ">
              Email
              <input type="email" value={form.email} onChange={(e) => changer('email', e.target.value)} required />
            </label>
            <label className="champ">
              Rôle
              <select value={form.role} onChange={(e) => changer('role', e.target.value)}>
                {ROLES.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <label className="champ">
              Service
              <select value={form.service_id ?? ''} onChange={(e) => changer('service_id', e.target.value)}>
                <option value="">(aucun)</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>{s.nom}</option>
                ))}
              </select>
            </label>
            {!form.id && (
              <label className="champ">
                Mot de passe temporaire
                <input type="password" minLength={8} value={form.mot_de_passe} onChange={(e) => changer('mot_de_passe', e.target.value)} required />
              </label>
            )}
            {form.id && (
              <label className="case">
                <input type="checkbox" checked={!!form.actif} onChange={(e) => changer('actif', e.target.checked)} />
                Compte actif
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
            <tr><th>Nom</th><th>Email</th><th>Rôle</th><th>Service</th><th>État</th><th></th></tr>
          </thead>
          <tbody>
            {liste.map((u) => (
              <tr key={u.id}>
                <td>{u.nom}</td>
                <td>{u.email}</td>
                <td>{u.role}</td>
                <td>{u.service ?? '-'}</td>
                <td>
                  <span className={u.actif ? 'badge ok' : 'badge off'}>{u.actif ? 'Actif' : 'Désactivé'}</span>
                </td>
                <td className="actions-ligne">
                  <button className="bouton-petit" onClick={() => setForm({ ...u, mot_de_passe: '' })}>Modifier</button>
                  <button className="bouton-petit" onClick={() => reinitialiser(u)}>Mot de passe</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}