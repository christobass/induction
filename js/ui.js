function heure() {
  return new Intl.DateTimeFormat("fr-FR", {hour: "2-digit", minute: "2-digit"}).format(new Date());
}

export function vider(element) {
  element.replaceChildren();
}

export function ajouterSeparateur(fil, texte) {
  const element = document.createElement("div");
  element.className = "separateur";
  element.textContent = texte;
  fil.append(element);
}

export function ajouterMessage(fil, entree) {
  const conteneur = document.createElement("div");
  const apprenant = entree.de === "apprenant";
  conteneur.className = `message ${apprenant ? "message-apprenant" : "message-christian"}`;

  const bulle = document.createElement("div");
  bulle.className = `bulle ${apprenant ? "bulle-apprenant" : "bulle-christian"}`;
  if (entree.etiquette === "scenario") {
    const etiquette = document.createElement("span");
    etiquette.className = "etiquette-scenario";
    etiquette.textContent = "Scénario d’illustration";
    bulle.append(etiquette);
  }
  const texte = document.createElement("p");
  texte.textContent = entree.texte;
  bulle.append(texte);

  const meta = document.createElement("div");
  meta.className = "meta-message";
  meta.textContent = entree.heure || heure();
  if (apprenant) {
    const coches = document.createElement("span");
    coches.className = "coches";
    coches.textContent = "✓✓";
    coches.setAttribute("aria-label", "lu");
    meta.append(coches);
  }
  bulle.append(meta);
  conteneur.append(bulle);
  fil.append(conteneur);
}

export function ajouterTransfert(fil, entree) {
  const conteneur = document.createElement("div");
  conteneur.className = "message message-christian";
  const transfert = document.createElement("div");
  transfert.className = "transfert";
  const etiquette = document.createElement("span");
  etiquette.className = "etiquette-scenario";
  etiquette.textContent = "Scénario d’illustration";
  const auteur = document.createElement("div");
  auteur.className = "transfert-auteur";
  auteur.textContent = entree.nom;
  const texte = document.createElement("p");
  texte.textContent = entree.texte;
  transfert.append(etiquette, auteur, texte);
  conteneur.append(transfert);
  fil.append(conteneur);
}

export function ajouterCarte(fil, entree) {
  const carte = document.createElement("article");
  carte.className = `carte carte-${entree.variante || "retenir"}`;
  const titre = document.createElement("h3");
  titre.textContent = entree.titre;
  const texte = document.createElement("p");
  texte.textContent = entree.texte;
  carte.append(titre, texte);
  if (entree.liens?.length) {
    const liens = document.createElement("div");
    liens.className = "carte-liens";
    for (const lien of entree.liens) {
      const ancre = document.createElement("a");
      ancre.href = lien.href;
      ancre.textContent = lien.libelle;
      liens.append(ancre);
    }
    carte.append(liens);
  }
  fil.append(carte);
}

export function ajouterNoteVocale(fil, entree) {
  const conteneur = document.createElement("div");
  conteneur.className = "message message-christian";
  const note = document.createElement("div");
  note.className = "note-vocale";
  if (entree.etiquette === "scenario") {
    const etiquette = document.createElement("span");
    etiquette.className = "etiquette-scenario";
    etiquette.textContent = "Scénario d’illustration";
    note.append(etiquette);
  }
  const auteur = document.createElement("strong");
  auteur.textContent = entree.nom || "Note vocale";
  const ligne = document.createElement("div");
  ligne.className = "onde-vocale";
  ligne.setAttribute("aria-label", "Note vocale simulée, transcription affichée");
  for (let i = 0; i < 18; i += 1) {
    const barre = document.createElement("i");
    barre.style.height = `${8 + ((i * 7) % 20)}px`;
    ligne.append(barre);
  }
  const transcription = document.createElement("p");
  transcription.textContent = entree.texte;
  note.append(auteur, ligne, transcription);
  conteneur.append(note);
  fil.append(conteneur);
}

export function ajouterIllustration(fil, entree) {
  const figure = document.createElement("figure");
  figure.className = "illustration-message";
  if (entree.etiquette === "scenario") {
    const etiquette = document.createElement("span");
    etiquette.className = "etiquette-scenario";
    etiquette.textContent = "Scénario d’illustration";
    figure.append(etiquette);
  }
  const image = document.createElement("img");
  image.src = entree.src;
  image.alt = entree.alt || "";
  image.width = 560;
  image.height = 260;
  const legende = document.createElement("figcaption");
  legende.textContent = entree.legende || "";
  figure.append(image, legende);
  fil.append(figure);
}

export function rendreTranscript(fil, transcript) {
  vider(fil);
  for (const entree of transcript) {
    if (entree.type === "separateur") ajouterSeparateur(fil, entree.texte);
    else if (entree.type === "message") ajouterMessage(fil, entree);
    else if (entree.type === "message_transfere") ajouterTransfert(fil, entree);
    else if (entree.type === "carte") ajouterCarte(fil, entree);
    else if (entree.type === "note_vocale") ajouterNoteVocale(fil, entree);
    else if (entree.type === "illustration") ajouterIllustration(fil, entree);
  }
  defilerEnBas(fil);
}

export function defilerEnBas(fil) {
  requestAnimationFrame(() => {
    fil.scrollTop = fil.scrollHeight;
  });
}

export function creerBoutonReponse(choix, options = {}) {
  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.className = "reponse";
  bouton.dataset.id = choix.id;
  bouton.setAttribute("aria-pressed", options.selectionne ? "true" : "false");
  if (options.position) {
    const compteur = document.createElement("span");
    compteur.className = "ordre-compteur";
    compteur.textContent = `${options.position}.`;
    bouton.append(compteur);
  }
  bouton.append(document.createTextNode(choix.libelle));
  return bouton;
}

export function afficherFrappe(zone, visible) {
  zone.hidden = !visible;
}
