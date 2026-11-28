import { createContext, useContext, useState } from 'react';
import api from '../api/client.js';

const AuthContext = createContext(null);

function lireSession() {
  try {
    return JSON.parse(localStorage.getItem('session'));
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(lireSession);

  async function connecter(email, motDePasse) {
    const { data } = await api.post('/auth/login', { email, mot_de_passe: motDePasse });
    localStorage.setItem('session', JSON.stringify(data));
    setSession(data);
    return data.utilisateur;
  }

  function deconnecter() {
    localStorage.removeItem('session');
    setSession(null);
  }

  const valeur = {
    utilisateur: session?.utilisateur ?? null,
    token: session?.token ?? null,
    connecter,
    deconnecter,
  };

  return <AuthContext.Provider value={valeur}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}