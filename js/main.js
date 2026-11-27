import {MoteurConversation} from "./engine.js";
import {rendreResultats} from "./results.js";
import {chargerEtat, effacerEtat, etatInitial, sauvegarderEtat} from "./state.js";

const $ = (selecteur) => document.querySelector(selecteur);
const elements = {
  accueil: $("#accueil"),
  application: $("#application"),
  fil: $("#fil"),
  reponses: $("#reponses"),
  zoneFrappe: $("#zone-frappe"),
  barre: $("#progression-barre"),
  progressionAccueil: $("#progression-accueil"),
  demarrer: $("#bouton-demarrer"),
  recommencer: $("#bouton-recommencer"),
  accelerer: $("#accelerer"),
  menu: $("#menu-lecons"),
  voile: $("#voile-menu"),
  listeLecons: $("#liste-lecons"),
  resultats: $("#resultats")
};

let config;
let catalogue;
let etat = chargerEtat();
let moteur;

async function chargerJson(chemin) {
  const reponse = await fetch(chemin);
  if (!reponse.ok) throw new Error(`Chargement impossible : ${chemin}`);
  return reponse.json();
}

function miseAJour() {
  const total = catalogue.lecons.length;
  const terminees = etat.terminees.filter((id) => catalogue.lecons.some((lecon) => lecon.id === id)).length;
  const progression = total ? Math.round((terminees / total) * 100) : 0;
  elements.barre.style.width = `${progression}%`;
  elements.progressionAccueil.textContent = etat.commence
    ? `${terminees} leçon${terminees > 1 ? "s" : ""} sur ${total}`
    : "Pas encore commencée";
  elements.demarrer.textContent = etat.commence ? "Reprendre" : "Démarrer la conversation";
  elements.recommencer.classList.toggle("bouton-cache", !etat.commence);
  elements.accelerer.setAttribute("aria-pressed", String(etat.acceleration));
  rendreMenu();
}

function rendreMenu() {
  elements.listeLecons.replaceChildren();
  for (const lecon of catalogue.lecons) {
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = "lien-lecon";
    if (lecon.id === etat.leconId) bouton.setAttribute("aria-current", "page");
    const numero = document.createElement("span");
    numero.className = "numero-lecon";
    numero.textContent = String(lecon.numero).padStart(2, "0");
    const titre = document.createElement("span");
    titre.textContent = lecon.titre;
    const statut = document.createElement("span");
    statut.className = "statut-lecon";
    statut.textContent = etat.terminees.includes(lecon.id) ? "✓" : "";
    bouton.append(numero, titre, statut);
    bouton.addEventListener("click", async () => {
      fermerMenu();
      await afficherApplication(lecon.id, false);
    });
    elements.listeLecons.append(bouton);
  }
}

async function afficherApplication(leconId, reprendre) {
  elements.accueil.hidden = true;
  elements.resultats.hidden = true;
  elements.application.hidden = false;
  etat.commence = true;
  sauvegarderEtat(etat);
  await moteur.chargerLecon(leconId, reprendre);
}

function prochaineLecon(id) {
  const index = catalogue.lecons.findIndex((lecon) => lecon.id === id);
  return catalogue.lecons[index + 1] || null;
}

function finLecon(id) {
  const suivante = prochaineLecon(id);
  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.className = "reponse reponse-validation";
  bouton.textContent = suivante ? `Continuer : ${suivante.titre}` : "Voir mon résultat";
  bouton.addEventListener("click", async () => {
    if (suivante) await afficherApplication(suivante.id, false);
    else {
      etat.termine = true;
      sauvegarderEtat(etat);
      afficherResultats();
    }
  });
  elements.reponses.replaceChildren(bouton);
  requestAnimationFrame(() => {
    elements.fil.scrollTo({top: elements.fil.scrollHeight, behavior: "instant"});
  });
}

function afficherResultats() {
  elements.accueil.hidden = true;
  elements.application.hidden = true;
  elements.resultats.hidden = false;
  rendreResultats(elements.resultats, etat, catalogue.lecons, {
    revoir: async (leconId) => {
      etat.termine = false;
      etat.terminees = etat.terminees.filter((id) => id !== leconId);
      etat.finsAffichees = etat.finsAffichees.filter((id) => id !== leconId);
      for (const collection of [etat.scores, etat.maximums, etat.tentatives]) {
        Object.keys(collection)
          .filter((cle) => cle.startsWith(`${leconId}:`))
          .forEach((cle) => delete collection[cle]);
      }
      if (leconId === "12-quiz-final") etat.quiz = null;
      sauvegarderEtat(etat);
      await afficherApplication(leconId, false);
    },
    rejouer: () => {
      effacerEtat();
      location.reload();
    }
  });
}

function ouvrirMenu() {
  elements.voile.hidden = false;
  elements.menu.inert = false;
  elements.menu.classList.add("ouvert");
  elements.menu.setAttribute("aria-hidden", "false");
  $("#fermer-menu").focus();
}

function fermerMenu() {
  elements.menu.classList.remove("ouvert");
  elements.menu.setAttribute("aria-hidden", "true");
  setTimeout(() => {
    elements.voile.hidden = true;
    elements.menu.inert = true;
    $("#ouvrir-menu").focus();
  }, 210);
}

async function initialiser() {
  [config, catalogue] = await Promise.all([
    chargerJson("./content/config.json"),
    chargerJson("./content/lecons.json")
  ]);
  if (etat.leconId && !catalogue.lecons.some((lecon) => lecon.id === etat.leconId)) {
    etat.leconId = catalogue.lecons[0].id;
    etat.noeudId = null;
    etat.termine = false;
  }
  etat.terminees = etat.terminees.filter((id) => catalogue.lecons.some((lecon) => lecon.id === id));
  etat.finsAffichees = etat.finsAffichees.filter((id) => catalogue.lecons.some((lecon) => lecon.id === id));
  sauvegarderEtat(etat);
  moteur = new MoteurConversation({
    etat,
    config,
    catalogue: catalogue.lecons,
    elements,
    surMiseAJour: miseAJour,
    surFin: finLecon
  });
  miseAJour();

  elements.demarrer.addEventListener("click", async () => {
    if (etat.termine) {
      afficherResultats();
      return;
    }
    const id = etat.leconId || catalogue.lecons[0].id;
    await afficherApplication(id, Boolean(etat.leconId));
  });
  elements.recommencer.addEventListener("click", () => {
    effacerEtat();
    etat = etatInitial();
    location.reload();
  });
  elements.accelerer.addEventListener("click", () => {
    etat.acceleration = !etat.acceleration;
    sauvegarderEtat(etat);
    miseAJour();
  });
  $("#ouvrir-menu").addEventListener("click", ouvrirMenu);
  $("#fermer-menu").addEventListener("click", fermerMenu);
  elements.voile.addEventListener("click", fermerMenu);
  document.addEventListener("keydown", (evenement) => {
    if (evenement.key === "Escape") fermerMenu();
  });
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch((erreur) => console.warn("Service worker", erreur));
  }
}

initialiser().catch((erreur) => {
  console.error(erreur);
  elements.accueil.querySelector(".accueil-intro").textContent =
    "La formation n’a pas pu être chargée. Ouvrez-la depuis un serveur local.";
});
