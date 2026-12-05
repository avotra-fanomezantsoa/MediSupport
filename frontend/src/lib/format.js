export function formaterDate(texte) {
  if (!texte) return '-';
  return new Date(texte.replace(' ', 'T')).toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export function formaterDuree(minutes) {
  const m = Math.abs(minutes);
  if (m < 60) return `${m} min`;
  if (m < 1440) return `${Math.floor(m / 60)} h ${m % 60} min`;
  return `${Math.floor(m / 1440)} j ${Math.floor((m % 1440) / 60)} h`;
}

export function texteDelai(t) {
  if (['ouvert', 'en cours'].includes(t.statut)) {
    return t.minutes_restantes >= 0
      ? `il reste ${formaterDuree(t.minutes_restantes)}`
      : `en retard de ${formaterDuree(t.minutes_restantes)}`;
  }
  if (t.sla_respecte === 1) return 'délai respecté';
  if (t.sla_respecte === 0) return 'délai dépassé';
  return '';
}

export function formaterJour(texte) {
  return texte ? new Date(`${texte}T00:00:00`).toLocaleDateString('fr-FR') : '-';
}