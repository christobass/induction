export function enregistrerReponse(etat, leconId, questionId, correcte) {
  const cle = `${leconId}:${questionId}`;
  const tentative = (etat.tentatives[cle] || 0) + 1;
  etat.tentatives[cle] = tentative;

  if (!(cle in etat.maximums)) {
    etat.maximums[cle] = 10;
  }

  if (correcte && !(cle in etat.scores)) {
    etat.scores[cle] = tentative === 1 ? 10 : tentative === 2 ? 5 : 0;
  }

  if (correcte) {
    etat.serie += 1;
    etat.meilleureSerie = Math.max(etat.meilleureSerie, etat.serie);
  } else {
    etat.serie = 0;
  }

  return {tentative, points: etat.scores[cle] || 0};
}

export function totalPoints(etat) {
  return Object.values(etat.scores).reduce((somme, valeur) => somme + valeur, 0);
}

export function totalMaximum(etat) {
  return Object.values(etat.maximums).reduce((somme, valeur) => somme + valeur, 0);
}

export function pourcentage(etat) {
  const maximum = totalMaximum(etat);
  return maximum ? Math.round((totalPoints(etat) / maximum) * 100) : 0;
}
