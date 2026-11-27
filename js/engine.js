import {sauvegarderEtat} from "./state.js";
import {enregistrerReponse} from "./scoring.js";
import {
  ajouterCarte,
  ajouterIllustration,
  ajouterMessage,
  ajouterNoteVocale,
  ajouterSeparateur,
  ajouterTransfert,
  afficherFrappe,
  creerBoutonReponse,
  defilerEnBas,
  rendreTranscript,
  vider
} from "./ui.js";

export function creerSuggestionsReponse(noeud) {
  return noeud.choix.map((choix) => ({...choix, valeur: choix.id}));
}

export function evaluerQuestion(noeud, reponse) {
  if (noeud.format === "choix_multiple") {
    const selection = Array.isArray(reponse) ? reponse : [];
    const correcte = noeud.choix.every(
      (choix) => selection.includes(choix.id) === Boolean(choix.correct)
    );
    return {
      correcte,
      retour: correcte ? noeud.retourCorrect : noeud.retourIncorrect,
      suivant: noeud.suivantCorrect
    };
  }
  if (noeud.format === "ordre") {
    const selection = Array.isArray(reponse) ? reponse : [];
    const correcte = noeud.ordreCorrect.every((id, index) => selection[index] === id);
    return {
      correcte,
      retour: correcte ? noeud.retourCorrect : noeud.retourIncorrect,
      suivant: noeud.suivantCorrect
    };
  }
  const choix = noeud.choix.find((item) => item.id === reponse);
  if (!choix) throw new Error(`Choix inconnu pour ${noeud.id} : ${reponse}`);
  const bonChoix = noeud.choix.find((item) => item.correct);
  return {
    correcte: Boolean(choix.correct),
    retour: choix.retour,
    suivant: choix.correct ? choix.suivant : bonChoix?.suivant || choix.suivant,
    choix
  };
}

export class MoteurConversation {
  constructor({etat, config, catalogue, elements, surMiseAJour, surFin}) {
    this.etat = etat;
    this.config = config;
    this.catalogue = catalogue;
    this.elements = elements;
    this.surMiseAJour = surMiseAJour;
    this.surFin = surFin;
    this.lecon = null;
    this.index = new Map();
    this.occupe = false;
    this.generation = 0;
  }

  async chargerLecon(leconId, reprendre = false) {
    const generation = ++this.generation;
    this.occupe = false;
    afficherFrappe(this.elements.zoneFrappe, false);
    const meta = this.catalogue.find((item) => item.id === leconId);
    if (!meta) throw new Error(`Leçon inconnue : ${leconId}`);
    const reponse = await fetch(meta.fichier);
    if (!reponse.ok) throw new Error(`Impossible de charger ${meta.fichier}`);
    this.lecon = await reponse.json();
    this.index = new Map(this.lecon.noeuds.map((noeud) => [noeud.id, noeud]));
    if (this.lecon.banqueQuestions && this.etat.quiz?.leconId === leconId) {
      this.construireQuiz();
    }

    if (!reprendre || this.etat.leconId !== leconId) {
      this.etat.leconId = leconId;
      this.etat.noeudId = this.lecon.debut;
      this.etat.selection = [];
      this.etat.cycles[leconId] = (this.etat.cycles[leconId] || 0) + 1;
      this.ajouterEntree({
        type: "separateur",
        texte: `Leçon ${this.lecon.numero} · ${this.lecon.titre}`
      });
    }
    sauvegarderEtat(this.etat);
    rendreTranscript(this.elements.fil, this.etat.transcript);
    this.surMiseAJour();
    await this.avancer(generation);
  }

  textePublic(texte = "") {
    return texte.replace(/\{\{([^}]+)\}\}/g, (_, chemin) => {
      const [groupe, cle] = chemin.split(".");
      if (groupe !== "camp" && groupe !== "urgence") return "";
      const donnees = this.config.donneesSensibles[groupe];
      if (!this.config.modePublic) return donnees[cle] ?? "";
      const correspondances = {
        fermeture: "fermeturePublique",
        nombreAbris: "nombreAbrisPublic",
        planDetaille: "planPublic",
        telephone: "telephonePublic",
        whatsapp: "whatsappPublic",
        radio: "radioPublic"
      };
      return donnees[correspondances[cle]] ?? "les informations communiquées sur le site";
    });
  }

  ajouterEntree(entree) {
    const complete = {
      ...entree,
      texte: this.textePublic(entree.texte),
      legende: this.textePublic(entree.legende)
    };
    this.etat.transcript.push(complete);
    sauvegarderEtat(this.etat);
    if (complete.type === "message") ajouterMessage(this.elements.fil, complete);
    else if (complete.type === "message_transfere") ajouterTransfert(this.elements.fil, complete);
    else if (complete.type === "carte") ajouterCarte(this.elements.fil, complete);
    else if (complete.type === "note_vocale") ajouterNoteVocale(this.elements.fil, complete);
    else if (complete.type === "illustration") ajouterIllustration(this.elements.fil, complete);
    else if (complete.type === "separateur") ajouterSeparateur(this.elements.fil, complete.texte);
    defilerEnBas(this.elements.fil);
  }

  async temporiser(texte) {
    if (this.etat.acceleration || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const duree = Math.max(300, Math.min(1200, texte.length * 18));
    afficherFrappe(this.elements.zoneFrappe, true);
    defilerEnBas(this.elements.fil);
    await new Promise((resolution) => setTimeout(resolution, duree));
    afficherFrappe(this.elements.zoneFrappe, false);
  }

  async avancer(generation = this.generation) {
    if (this.occupe) return;
    this.occupe = true;
    vider(this.elements.reponses);
    try {
      let continuer = true;
      while (continuer) {
        if (generation !== this.generation) return;
        const noeud = this.index.get(this.etat.noeudId);
        if (!noeud) throw new Error(`Nœud introuvable : ${this.etat.noeudId}`);
        continuer = false;

        if (noeud.type === "message") {
          await this.temporiser(noeud.texte);
          if (generation !== this.generation) return;
          this.ajouterEntree({
            type: "message",
            de: noeud.de || "christian",
            texte: noeud.texte,
            etiquette: noeud.etiquette
          });
          this.etat.noeudId = noeud.suivant;
          sauvegarderEtat(this.etat);
          continuer = true;
        } else if (noeud.type === "message_transfere") {
          await this.temporiser(noeud.texte);
          if (generation !== this.generation) return;
          this.ajouterEntree({
            type: "message_transfere",
            nom: noeud.nom,
            texte: noeud.texte,
            etiquette: noeud.etiquette
          });
          this.etat.noeudId = noeud.suivant;
          sauvegarderEtat(this.etat);
          continuer = true;
        } else if (noeud.type === "note_vocale") {
          await this.temporiser(noeud.texte);
          if (generation !== this.generation) return;
          this.ajouterEntree({
            type: "note_vocale",
            nom: noeud.nom,
            texte: noeud.texte,
            etiquette: noeud.etiquette
          });
          this.etat.noeudId = noeud.suivant;
          sauvegarderEtat(this.etat);
          continuer = true;
        } else if (noeud.type === "illustration") {
          this.ajouterEntree({
            type: "illustration",
            src: noeud.src,
            alt: noeud.alt,
            legende: noeud.legende,
            etiquette: noeud.etiquette
          });
          this.etat.noeudId = noeud.suivant;
          sauvegarderEtat(this.etat);
          continuer = true;
        } else if (noeud.type === "carte") {
          let liens = noeud.liens;
          if (noeud.contactUrgence && !this.config.modePublic) {
            const urgence = this.config.donneesSensibles.urgence;
            liens = [
              {libelle: "Appeler", href: `tel:${urgence.telephone.replaceAll(" ", "")}`},
              {libelle: "WhatsApp", href: `https://wa.me/${urgence.whatsapp.replace(/\D/g, "")}`}
            ];
          }
          this.ajouterEntree({
            type: "carte",
            variante: noeud.variante,
            titre: noeud.titre,
            texte: noeud.texte,
            liens
          });
          this.etat.noeudId = noeud.suivant;
          sauvegarderEtat(this.etat);
          continuer = true;
        } else if (noeud.type === "question" || noeud.type === "branchement") {
          await this.afficherQuestion(noeud);
        } else if (noeud.type === "quiz") {
          this.preparerQuiz(noeud);
          continuer = true;
        } else if (noeud.type === "fin_lecon") {
          await this.finirLecon(noeud);
        }
      }
    } finally {
      if (generation === this.generation) {
        this.occupe = false;
        this.surMiseAJour();
      }
    }
  }

  melanger(tableau) {
    const resultat = [...tableau];
    for (let i = resultat.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [resultat[i], resultat[j]] = [resultat[j], resultat[i]];
    }
    return resultat;
  }

  preparerQuiz(noeud) {
    if (!this.etat.quiz || this.etat.quiz.leconId !== this.lecon.id) {
      const questions = this.melanger(this.lecon.banqueQuestions).slice(0, noeud.nombre || 15);
      this.etat.quiz = {
        leconId: this.lecon.id,
        questions: questions.map((question) => question.id),
        ordres: Object.fromEntries(
          questions.map((question) => [question.id, this.melanger(question.choix.map((choix) => choix.id))])
        )
      };
    }
    this.construireQuiz();
    this.etat.noeudId = "quiz-1";
    sauvegarderEtat(this.etat);
  }

  construireQuiz() {
    const selection = this.etat.quiz;
    selection.questions.forEach((questionId, index) => {
      const source = this.lecon.banqueQuestions.find((question) => question.id === questionId);
      const ordre = selection.ordres[questionId];
      const suivant = index === selection.questions.length - 1 ? "quiz-conclusion" : `quiz-${index + 2}`;
      const choix = ordre.map((id) => {
        const original = source.choix.find((item) => item.id === id);
        return {
          ...original,
          suivant
        };
      });
      this.index.set(`quiz-${index + 1}`, {
        ...source,
        id: `quiz-${index + 1}`,
        type: "question",
        format: source.format || "choix_unique",
        texte: `${index + 1}/15 · ${source.texte}`,
        choix
      });
    });
  }

  questionDejaAffichee(noeud) {
    const cycle = this.etat.cycles[this.lecon.id] || 1;
    return this.etat.transcript.some(
      (entree) => entree.type === "message" && entree.questionId === `${this.lecon.id}:${cycle}:${noeud.id}`
    );
  }

  async afficherQuestion(noeud) {
    if (!this.questionDejaAffichee(noeud)) {
      await this.temporiser(noeud.texte);
      this.ajouterEntree({
        type: "message",
        de: "christian",
        texte: noeud.texte,
        questionId: `${this.lecon.id}:${this.etat.cycles[this.lecon.id] || 1}:${noeud.id}`
      });
    }
    this.etat.selection = [];
    sauvegarderEtat(this.etat);
    this.rendreControles(noeud);
  }

  rendreControles(noeud) {
    vider(this.elements.reponses);
    if (this.lecon.id !== "12-quiz-final") {
      this.rendreSuggestionsConversationnelles(noeud);
      return;
    }

    const multiple = noeud.format === "choix_multiple";
    const ordre = noeud.format === "ordre";
    if (multiple || ordre) {
      const instruction = document.createElement("p");
      instruction.className = "instruction-reponse";
      instruction.textContent = multiple
        ? "Sélectionnez toutes les réponses utiles, puis validez."
        : "Sélectionnez les actions dans le bon ordre.";
      this.elements.reponses.append(instruction);
    }

    for (const choix of noeud.choix) {
      const position = ordre ? this.etat.selection.indexOf(choix.id) + 1 : 0;
      const bouton = creerBoutonReponse(choix, {
        selectionne: this.etat.selection.includes(choix.id),
        position
      });
      bouton.addEventListener("click", () => {
        if (multiple) this.basculerSelection(noeud, choix.id);
        else if (ordre) this.ajouterOrdre(noeud, choix.id);
        else this.repondreUnique(noeud, choix);
      });
      this.elements.reponses.append(bouton);
    }

    if (multiple || ordre) {
      const valider = document.createElement("button");
      valider.type = "button";
      valider.className = "reponse reponse-validation";
      valider.textContent = "Valider";
      valider.disabled = multiple ? this.etat.selection.length === 0 : this.etat.selection.length !== noeud.choix.length;
      valider.addEventListener("click", () => this.validerSelection(noeud));
      this.elements.reponses.append(valider);
    }
  }

  rendreSuggestionsConversationnelles(noeud) {
    for (const suggestion of creerSuggestionsReponse(noeud)) {
      const bouton = creerBoutonReponse(suggestion);
      bouton.addEventListener("click", () => {
        if (Array.isArray(suggestion.valeur)) {
          this.etat.selection = [...suggestion.valeur];
          sauvegarderEtat(this.etat);
          this.validerSelection(noeud);
        } else {
          this.repondreUnique(noeud, suggestion);
        }
      });
      this.elements.reponses.append(bouton);
    }
  }

  basculerSelection(noeud, id) {
    const position = this.etat.selection.indexOf(id);
    if (position >= 0) this.etat.selection.splice(position, 1);
    else this.etat.selection.push(id);
    sauvegarderEtat(this.etat);
    this.rendreControles(noeud);
  }

  ajouterOrdre(noeud, id) {
    const position = this.etat.selection.indexOf(id);
    if (position >= 0) this.etat.selection.splice(position, 1);
    else this.etat.selection.push(id);
    sauvegarderEtat(this.etat);
    this.rendreControles(noeud);
  }

  async repondreUnique(noeud, choix) {
    if (this.occupe) return;
    this.occupe = true;
    vider(this.elements.reponses);
    try {
      const evaluation = evaluerQuestion(noeud, choix.id);
      this.ajouterEntree({type: "message", de: "apprenant", texte: choix.libelle});
      enregistrerReponse(this.etat, this.lecon.id, noeud.id, evaluation.correcte);
      await this.temporiser(evaluation.retour);
      this.ajouterEntree({type: "message", de: "christian", texte: evaluation.retour});
      this.etat.noeudId = evaluation.suivant;
      this.etat.selection = [];
      sauvegarderEtat(this.etat);
    } finally {
      this.occupe = false;
    }
    await this.avancer();
  }

  async validerSelection(noeud) {
    if (this.occupe) return;
    const ordre = noeud.format === "ordre";
    const evaluation = evaluerQuestion(noeud, this.etat.selection);
    const libelles = this.etat.selection.map(
      (id, index) => `${ordre ? `${index + 1}. ` : ""}${noeud.choix.find((choix) => choix.id === id).libelle}`
    );
    this.occupe = true;
    vider(this.elements.reponses);
    try {
      this.ajouterEntree({type: "message", de: "apprenant", texte: libelles.join("\n")});
      enregistrerReponse(this.etat, this.lecon.id, noeud.id, evaluation.correcte);
      await this.temporiser(evaluation.retour);
      this.ajouterEntree({type: "message", de: "christian", texte: evaluation.retour});
      this.etat.noeudId = evaluation.suivant;
      this.etat.selection = [];
      sauvegarderEtat(this.etat);
    } finally {
      this.occupe = false;
    }
    await this.avancer();
  }

  async finirLecon(noeud) {
    afficherFrappe(this.elements.zoneFrappe, false);
    if (this.etat.finsAffichees.includes(this.lecon.id)) {
      this.surFin(this.lecon.id);
      return;
    }
    if (!this.etat.terminees.includes(this.lecon.id)) this.etat.terminees.push(this.lecon.id);
    await this.temporiser(noeud.texte);
    this.ajouterEntree({type: "message", de: "christian", texte: noeud.texte});
    this.ajouterEntree({
      type: "carte",
      variante: "succes",
      titre: "Leçon terminée",
      texte: `Vous avez terminé « ${this.lecon.titre} ».`
    });
    this.etat.finsAffichees.push(this.lecon.id);
    sauvegarderEtat(this.etat);
    this.surMiseAJour();
    this.surFin(this.lecon.id);
  }
}
