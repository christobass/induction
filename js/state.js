const CLE = "orezone-induction-etat-v1";
let memoire = null;

export function etatInitial() {
  return {
    version: 1,
    commence: false,
    termine: false,
    leconId: null,
    noeudId: null,
    transcript: [],
    terminees: [],
    finsAffichees: [],
    tentatives: {},
    scores: {},
    maximums: {},
    cycles: {},
    serie: 0,
    meilleureSerie: 0,
    selection: [],
    quiz: null,
    acceleration: false
  };
}

export function chargerEtat() {
  try {
    const brut = localStorage.getItem(CLE);
    if (brut) return {...etatInitial(), ...JSON.parse(brut)};
  } catch {
    // Le repli mémoire maintient l’application utilisable en navigation privée stricte.
  }
  return memoire ? structuredClone(memoire) : etatInitial();
}

export function sauvegarderEtat(etat) {
  memoire = structuredClone(etat);
  try {
    localStorage.setItem(CLE, JSON.stringify(etat));
  } catch {
    // Aucune donnée ne quitte l’appareil ; l’état reste disponible en mémoire.
  }
}

export function effacerEtat() {
  memoire = null;
  try {
    localStorage.removeItem(CLE);
  } catch {
    // Rien d’autre à faire si le stockage est indisponible.
  }
}
