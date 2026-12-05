import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { BadgeStatut } from '../../components/Badges.jsx';
import { formaterDate } from '../../lib/format.js';

export default function Accueil() {
  const { utilisateur } = useAuth();
  const [resume, setResume] = useState(null);
  const [recents, setRecents] = useState([]);
  const [erreur, setErreur] = useState('');

  // À l'ouverture : demander les compteurs et les 5 derniers tickets
  useEffect(() => {
    Promise.all([api.get('/tickets/resume'), api.get('/tickets', { params: { limite: 5 } })])
      .then(([r, t]) => { setResume(r.data); setRecents(t.data.tickets); })
      .catch(() => setErreur("Impossible de charger l'accueil"));
  }, []);

  const compteurs = resume && [
    { titre: 'Ouverts', valeur: resume.ouvert },
    { titre: 'En cours', valeur: resume.en_cours },
    { titre: 'À confirmer', valeur: resume.resolu },
    { titre: 'En retard', valeur: resume.en_retard, alerte: true },
  ];

  return (
    <div>
      <div className="entete-page">
        <h1>Bonjour {utilisateur.nom.split(' ')[0]}</h1>
        <Link to="/employe/nouveau-ticket" className="bouton bouton-auto lien-bouton">Nouveau ticket</Link>
      </div>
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
      <h2>Mes derniers tickets</h2>
      <ul className="liste-simple">
        {recents.map((t) => (
          <li key={t.id}>
            <Link to={`/employe/tickets/${t.id}`} className="lien">#{t.id} {t.titre}</Link>
            <span><BadgeStatut statut={t.statut} /> <span className="discret">{formaterDate(t.cree_le)}</span></span>
          </li>
        ))}
        {recents.length === 0 && <li className="discret">Aucun ticket pour le moment</li>}
      </ul>
      <p className="discret">« À confirmer » : tickets que le technicien a résolus et que vous devez confirmer.</p>
    </div>
  );
}