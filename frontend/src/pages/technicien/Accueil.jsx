import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { BadgeUrgence } from '../../components/Badges.jsx';
import { texteDelai } from '../../lib/format.js';

export default function Accueil() {
  const { utilisateur } = useAuth();
  const [resume, setResume] = useState(null);
  const [file, setFile] = useState({ total: 0, tickets: [] });
  const [erreur, setErreur] = useState('');

  function charger() {
    return Promise.all([
      api.get('/tickets/resume'),
      api.get('/tickets', { params: { file: 1, tri: 'urgence', limite: 10 } }),
    ])
      .then(([r, f]) => { setResume(r.data); setFile(f.data); })
      .catch(() => setErreur("Impossible de charger l'accueil"));
  }

  useEffect(() => { charger(); }, []);

  // « Prendre en charge » : le ticket devient le mien
  async function prendre(id) {
    setErreur('');
    try {
      await api.put(`/tickets/${id}/assigner`);
      await charger();
    } catch (err) {
      setErreur(err.response?.data?.message ?? 'Erreur du serveur');
    }
  }

  const compteurs = resume && [
    { titre: 'À démarrer', valeur: resume.ouvert },
    { titre: 'En cours', valeur: resume.en_cours },
    { titre: 'En retard', valeur: resume.en_retard, alerte: true },
    { titre: 'File non assignée', valeur: file.total },
  ];

  return (
    <div>
      <h1>Bonjour {utilisateur.nom.split(' ')[0]}</h1>
      {erreur && <div className="erreur">{erreur}</div>}
      {compteurs && (
        <div className="compteurs">
          {compteurs.map((c) => (
            <div key={c.titre} className={c.alerte ? 'compteur alerte' : 'compteur'}>
              <span>{c.titre}</span>
              <strong>{c.valeur}</strong>
            </div>
          ))}
        </div>
      )}
      <h2>File non assignée (les plus urgents d'abord)</h2>
      <ul className="liste-simple">
        {file.tickets.map((t) => (
          <li key={t.id}>
            <span>
              <Link to={`/technicien/tickets/${t.id}`} className="lien">#{t.id} {t.titre}</Link>{' '}
              <BadgeUrgence urgence={t.urgence} />
            </span>
            <span>
              <span className={t.en_retard === 1 ? 'texte-retard' : 'discret'}>{texteDelai(t)}</span>{' '}
              <button className="bouton-petit plein" onClick={() => prendre(t.id)}>Prendre en charge</button>
            </span>
          </li>
        ))}
        {file.tickets.length === 0 && <li className="discret">Aucun ticket en attente</li>}
      </ul>
      <p className="discret">Les compteurs « À démarrer », « En cours » et « En retard » concernent vos propres tickets.</p>
    </div>
  );
}