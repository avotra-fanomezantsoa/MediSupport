import { useState } from 'react';
import Produits from './stock/Produits.jsx';
import Lots from '../../components/Lots.jsx';
import Mouvements from './stock/Mouvements.jsx';
import Fournisseurs from './stock/Fournisseurs.jsx';

const ONGLETS = [
  ['produits', 'Produits'],
  ['lots', 'Lots'],
  ['mouvements', 'Mouvements'],
  ['fournisseurs', 'Fournisseurs'],
];

export default function Stock() {
  const [onglet, setOnglet] = useState('produits');
  return (
    <div>
      <h1>Stock</h1>
      <div className="onglets">
        {ONGLETS.map(([cle, titre]) => (
          <button key={cle} className={onglet === cle ? 'actif' : ''} onClick={() => setOnglet(cle)}>{titre}</button>
        ))}
      </div>
      {onglet === 'produits' && <Produits />}
      {onglet === 'lots' && <Lots />}
      {onglet === 'mouvements' && <Mouvements />}
      {onglet === 'fournisseurs' && <Fournisseurs />}
    </div>
  );
}