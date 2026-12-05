export function formaterDate(texte) {
  if (!texte) return '-';
  return new Date(texte.replace(' ', 'T')).toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}