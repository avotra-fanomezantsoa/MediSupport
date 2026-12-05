import { useState } from 'react';
import Produits from './stock/Produits.jsx';
import Fournisseurs from './stock/Fournisseurs.jsx';

export default function Stock() {
  const [onglet, setOnglet] = useState('produits');
  return (
    <div>
      <h1>Stock</h1>
      <div className="onglets">
        <button className={onglet === 'produits' ? 'actif' : ''} onClick={() => setOnglet('produits')}>Produits</button>
        <button className={onglet === 'fournisseurs' ? 'actif' : ''} onClick={() => setOnglet('fournisseurs')}>Fournisseurs</button>
      </div>
      {onglet === 'produits' ? <Produits /> : <Fournisseurs />}
    </div>
  );
}