import jwt from 'jsonwebtoken';

export function authentifier(req, res, next) {
  const entete = req.headers.authorization || '';
  const [type, token] = entete.split(' ');
  if (type !== 'Bearer' || !token) return res.status(401).json({ message: 'Connexion requise' });
  try {
    req.utilisateur = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: 'Session expirée ou invalide' });
  }
}

export function autoriser(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.utilisateur.role)) {
      return res.status(403).json({ message: 'Accès refusé pour votre rôle' });
    }
    next();
  };
}