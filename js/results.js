import {pourcentage, totalMaximum, totalPoints} from "./scoring.js";

function element(genre, texte, classe) {
  const noeud = document.createElement(genre);
  if (texte) noeud.textContent = texte;
  if (classe) noeud.className = classe;
  return noeud;
}

function bilanParLecon(etat, catalogue) {
  return catalogue.map((lecon) => {
    const prefixe = `${lecon.id}:`;
    const cles = Object.keys(etat.maximums).filter((cle) => cle.startsWith(prefixe));
    const maximum = cles.reduce((somme, cle) => somme + etat.maximums[cle], 0);
    const points = cles.reduce((somme, cle) => somme + (etat.scores[cle] || 0), 0);
    return {
      ...lecon,
      maximum,
      points,
      pourcentage: maximum ? Math.round((points / maximum) * 100) : 0
    };
  }).filter((lecon) => lecon.maximum > 0);
}

function listeBilan(titre, donnees, vide) {
  const section = element("section", "", "bilan-lecons");
  section.append(element("h2", titre));
  if (!donnees.length) {
    section.append(element("p", vide));
    return section;
  }
  const liste = document.createElement("ul");
  donnees.forEach((item) => {
    liste.append(element("li", `${item.titre} · ${item.pourcentage} %`));
  });
  section.append(liste);
  return section;
}

export function rendreResultats(conteneur, etat, catalogue, actions) {
  conteneur.replaceChildren();
  const enTete = element("header", "", "resultats-entete");
  const marque = element("p", "CONVERSATION TERMINÉE", "marque-resultat");
  const titre = element("h1", "Vos réflexes de sûreté");
  titre.id = "titre-resultats";
  const conclusion = element(
    "p",
    "Christian : « Merci pour votre attention. Continuez à appliquer ces réflexes et à signaler vos doutes. »",
    "conclusion-christian"
  );
  enTete.append(marque, titre, conclusion);

  const score = element("section", "", "bloc-score");
  score.append(
    element("strong", `${pourcentage(etat)} %`, "score-final"),
    element("p", `${totalPoints(etat)} points sur ${totalMaximum(etat)} · meilleure série : ${etat.meilleureSerie}`)
  );

  const bilan = bilanParLecon(etat, catalogue);
  const colonnes = element("div", "", "colonnes-bilan");
  colonnes.append(
    listeBilan("Points forts", bilan.filter((item) => item.pourcentage >= 75), "Aucun thème n’atteint encore 75 %."),
    listeBilan("À revoir", bilan.filter((item) => item.pourcentage < 75), "Aucun thème prioritaire à revoir.")
  );

  const reflexes = element("section", "", "recapitulatif");
  reflexes.append(element("h2", "Les réflexes à retenir"));
  const liste = document.createElement("ul");
  [
    "Porter le badge visiblement.",
    "Appliquer la tolérance zéro alcool.",
    "Donner l’alerte par un canal officiel.",
    "Rejoindre immédiatement l’abri le plus proche au signal.",
    "Préparer tout déplacement avant le départ.",
    "Ne pas diffuser une information incertaine ; la signaler à la Sûreté."
  ].forEach((texte) => liste.append(element("li", texte)));
  reflexes.append(liste);

  const commandes = element("div", "", "commandes-resultats");
  const revoir = document.createElement("select");
  revoir.setAttribute("aria-label", "Leçon à revoir");
  catalogue.filter((lecon) => lecon.id !== "12-quiz-final").forEach((lecon) => {
    const option = document.createElement("option");
    option.value = lecon.id;
    option.textContent = `Leçon ${lecon.numero} · ${lecon.titre}`;
    revoir.append(option);
  });
  const lancerRevue = element("button", "Revoir cette leçon", "bouton-secondaire");
  lancerRevue.type = "button";
  lancerRevue.addEventListener("click", () => actions.revoir(revoir.value));
  const rejouer = element("button", "Rejouer toute la formation", "bouton-secondaire");
  rejouer.type = "button";
  rejouer.addEventListener("click", actions.rejouer);
  commandes.append(revoir, lancerRevue, rejouer);
  conteneur.append(enTete, score, colonnes, reflexes, commandes);
}
