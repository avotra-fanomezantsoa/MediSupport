import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { accueilDuRole } from '../menus.js';

export default function Login() {
  const { utilisateur, connecter } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(false);

  if (utilisateur) return <Navigate to={accueilDuRole(utilisateur.role)} replace />;

  async function soumettre(e) {
    e.preventDefault();
    setErreur('');
    setChargement(true);
    try {
      const u = await connecter(email, motDePasse);
      navigate(accueilDuRole(u.role), { replace: true });
    } catch (err) {
      setErreur(err.response?.data?.message ?? 'Impossible de joindre le serveur');
    } finally {
      setChargement(false);
    }
  }

  return (
    <div className="page-login">
      <form className="carte-login" onSubmit={soumettre}>
        <h1>MediSupport</h1>
        <p className="slogan">L&apos;intelligence au service de la gestion et de l&apos;assistance.</p>
        {erreur && (
          <div className="erreur" role="alert">
            {erreur}
          </div>
        )}
        <label className="champ">
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </label>
        <label className="champ">
          Mot de passe
          <input type="password" value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} required />
        </label>
        <button className="bouton" disabled={chargement}>
          {chargement ? 'Connexion...' : 'Se connecter'}
        </button>
      </form>
    </div>
  );
}