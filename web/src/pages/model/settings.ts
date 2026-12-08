import { CORAL, MINT, SKY } from "../../components/lab/view";
import { FAMILY_NAMES, INPUT_NAMES } from "../../lib/challenges/model";
import { DEGREES, NOISE, type Degree, type Input, type Line } from "../../lib/demos/model";
import { tr } from "../../lib/i18n";

// The settings and the questions of the "what is a model" fiche, shared by its lesson, its workshop and its challenges.

export const PARTS = [
  { id: "hand", name: tr("Une règle à boutons", "A rule with knobs") }, { id: "family", name: tr("Des boutons et des réglages", "Knobs and settings") },
  { id: "predict", name: tr("Un logement jamais vu", "An apartment never seen") }, { id: "simplest", name: tr("La réponse la plus simple", "The simplest answer") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  hand: tr("Quatorze logements, leur surface et leur loyer. Une droite a deux boutons, la pente et le départ : réglez-les à la main pour qu’elle passe au plus près des loyers, puis regardez ce que trouve l’ordinateur.",
    "Fourteen apartments, their area and their rent. A line has two knobs, the slope and the intercept: set them by hand so it passes as close as possible to the rents, then see what the computer finds."),
  family: tr("Une droite n’est qu’une famille de règles. Une constante, une parabole, une courbe à huit boutons : vous choisissez la famille, l’ordinateur trouve ses boutons. Voyez ce que chaque choix donne sur les logements vus et sur des logements nouveaux.",
    "A line is only one family of rules. A constant, a parabola, an eight-knob curve: you choose the family, the computer finds its knobs. See what each choice gives on the apartments seen and on new apartments."),
  predict: tr("Une fois ses boutons trouvés, la règle répond pour n’importe quelle surface. Demandez-lui un loyer près des logements vus, puis loin d’eux, et comparez à ce que ces logements se louent vraiment.",
    "Once its knobs are found, the rule answers for any area. Ask it for a rent near the apartments seen, then far from them, and compare with what such apartments really rent for."),
  simplest: tr("Une règle ne vaut que ce qu’elle gagne sur la réponse la plus simple : toujours donner le loyer moyen. Donnez-lui la surface, ou le numéro de la rue, et voyez ce qu’elle gagne.",
    "A rule is only worth what it gains over the simplest answer: always give the average rent. Give it the area, or the street number, and see what it gains."),
};

export const SLOPE_Q = tr("Quelle pente ?", "What slope?");
export const START_Q = tr("Quel départ ?", "What intercept?");
export const SHOWN_Q = tr("Voir le meilleur réglage de l’ordinateur ?", "See the computer’s best setting?");
export const FAMILY_Q = tr("Quelle famille de règles ?", "Which family of rules?");
export const SIZE_Q = tr("Pour quelle surface ?", "For what area?");
export const INPUT_Q = tr("Que regarde la règle ?", "What does the rule look at?");
export const NOISE_Q = tr("De combien les loyers varient-ils au hasard ?", "How much do rents vary at random?");

export const FAMILIES: [Degree, string][] = DEGREES.map((d) => [d, FAMILY_NAMES[d]]);
export const RULES: [Degree, string][] = FAMILIES.filter(([d]) => d !== 0);
export const INPUTS: [Input, string][] = [["size", INPUT_NAMES.size], ["street", INPUT_NAMES.street]];
export const SHOWN: [boolean, string][] = [[false, tr("non", "no")], [true, tr("oui, le montrer", "yes, show it")]];

export const OPENING = { line: { slope: 10, start: 200 } as Line, shown: false, family: 1 as Degree, predicted: 1 as Degree, size: 60, input: "size" as Input, rule: 1 as Degree, noise: NOISE };

export const LEGEND_RULE: [string, string][] = [[SKY, tr("logements vus", "apartments seen")], [CORAL, tr("la règle", "the rule")], [MINT, tr("loyer moyen réel", "real average rent")]];

