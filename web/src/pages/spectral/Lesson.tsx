import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice } from "../../components/lab/Controls";
import { cutRun, FIRST_NEIGHBOURS, graphRun, groupsIn, nearZero, percent, type Shape } from "../../lib/challenges/spectral";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { linksReading, partitionReading, spectrumReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { FEW_OPTIONS, METHOD_OPTIONS, METHOD_Q, NEIGHBOURS_Q, SHAPE_OPTIONS, SHAPE_Q, type Method } from "./settings";
import { CutStage, GraphStage, SpectrumStage } from "./views";

const nearest = (value: number, targets: number[]) => targets.indexOf(targets.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a)));
const NB = FIRST_NEIGHBOURS;

/** The lesson of spectral clustering: groups held by their neighbours, a graph, its eigenvalues, and what spoils it. */
export function SpectralLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [shape1, setShape1] = useState<Shape>("blobs");
  const [neighbours2, setNeighbours2] = useState(3);
  const [shape3, setShape3] = useState<Shape>("rings");
  const [method4, setMethod4] = useState<Method>("plain");
  const [neighbours5, setNeighbours5] = useState(NB);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated points, not written down.
  const k = groupsIn("rings");
  const rings = cutRun("rings", NB, k);
  const linked = graphRun("rings", NB);
  const blobs = graphRun("blobs", NB);
  const many = cutRun("rings", 40, k);
  const crescents = cutRun("crescents", NB, groupsIn("crescents"));
  const few = cutRun("rings", 3, k);
  const here1 = cutRun(shape1, NB, groupsIn(shape1));
  const here2 = graphRun("rings", neighbours2);
  const here3 = graphRun(shape3, NB);
  const here4 = cutRun("rings", NB, k);
  const here5 = cutRun("rings", neighbours5, k);
  const graph5 = graphRun("rings", neighbours5);

  const right1 = nearest(rings.plain, [1, 0.67, 0.5]);
  const right2 = linked.cross < 0.001 ? 2 : linked.cross < 0.05 ? 1 : 0;
  const right3 = nearZero(blobs.values) - 1;
  const right4 = nearest(rings.right, [0.63, 0.8, 1]);
  const right5 = nearest(many.right, [1, 0.8, 0.55]);

  const pair = (a: string, av: string, b: string, bv: string) => <div className="lesson-readout"><span>{a} <b>{av}</b></span><span>{b} <b>{bv}</b></span></div>;
  const readout = (active: number) => {
    if (active === 0) return pair(tr("k-means : points bien regroupés", "k-means: points rightly grouped"), percent(here1.plain), tr("à regarder", "to look at"), SHAPE_OPTIONS.find(([s]) => s === shape1)![1]);
    if (active === 1) return pair(tr("voisins", "neighbours"), String(neighbours2), tr("morceaux du graphe", "pieces of the graph"), String(here2.pieces));
    if (active === 2) return pair(tr("valeurs propres presque nulles", "almost null eigenvalues"), String(nearZero(here3.values)), tr("groupes réels", "real groups"), String(groupsIn(shape3)));
    if (active === 3) return pair(tr("points bien regroupés", "points rightly grouped"), percent(method4 === "spectral" ? here4.right : here4.plain), tr("méthode", "method"), method4 === "spectral" ? tr("spectral", "spectral") : "k-means");
    return pair(tr("voisins", "neighbours"), String(neighbours5), tr("points bien regroupés", "points rightly grouped"), percent(here5.right));
  };
  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <CutStage shape={shape1} neighbours={NB} method="plain" />}
      {active === 1 && <GraphStage shape="rings" neighbours={neighbours2} />}
      {active === 2 && <SpectrumStage shape={shape3} neighbours={NB} />}
      {active === 3 && <CutStage shape="rings" neighbours={NB} method={method4} />}
      {active >= 4 && <GraphStage shape="rings" neighbours={neighbours5} k={k} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Des groupes qui ne sont pas des boules", "Groups that are not balls")}
          keep={guessed.balls ? tr("k-means range un point dans le groupe dont le centre est le plus proche : il ne trouve que des boules. Un anneau autour d’un disque, des croissants imbriqués sont coupés en deux, quel que soit le départ.", "k-means puts a point in the group whose centre is nearest: it only finds balls. A ring around a disk, interlocking crescents are cut in two, whatever the start.") : undefined}>
          <p>{tr("Sur trois boules, k-means n’a aucun mal. Choisissez maintenant un disque entouré d’un anneau, ou deux croissants : pour l’œil, deux groupes évidents ; pour k-means, qui cherche des centres, aucun centre ne représente un anneau.", "On three balls, k-means has no trouble. Now choose a disk surrounded by a ring, or two crescents: to the eye, two obvious groups; to k-means, which looks for centres, no centre stands for a ring.")}</p>
          <Quiz question={tr("Sur le disque et l’anneau, k-means regroupe bien…", "On the disk and the ring, k-means groups rightly…")}
            options={[tr("presque tous les points", "nearly all the points"), tr("environ les deux tiers", "about two thirds"), tr("à peu près la moitié", "about half")]} right={right1}
            onAnswer={() => { guess("balls"); setShape1("rings"); }}
            why={tr(`${percent(rings.plain)} : il coupe l’ensemble par une droite, au lieu de séparer le disque de l’anneau. Sur deux croissants, ${percent(crescents.plain)}.`, `${percent(rings.plain)}: it cuts the whole with a straight line instead of separating the disk from the ring. On two crescents, ${percent(crescents.plain)}.`)} />
          <Do>
            <Choice question={SHAPE_Q} value={shape1} options={SHAPE_OPTIONS} onChange={setShape1} />
          </Do>
          <See>{tr(`Sur ${SHAPE_OPTIONS.find(([s]) => s === shape1)![1]}, k-means regroupe bien ${percent(here1.plain)} des points.`, `On ${SHAPE_OPTIONS.find(([s]) => s === shape1)![1]}, k-means groups ${percent(here1.plain)} of the points rightly.`)}</See>
        </Step>

        <Step title={tr("Un graphe de voisins", "A graph of neighbours")}
          keep={guessed.graph ? tr("relier chaque point à ses plus proches voisins donne un graphe. Un groupe reconnaissable à sa forme en est un morceau : fortement relié en dedans, presque pas relié avec les autres.", "linking each point to its nearest neighbours gives a graph. A group recognisable by its shape is a piece of it: strongly linked inside, almost not linked to the others.") : undefined}>
          <p>{tr("Chaque point est relié à ses plus proches voisins, d’un trait d’autant plus foncé que le lien pèse. Un lien entre deux groupes réels serait un pont, en corail. Le nombre de voisins se règle.", "Each point is linked to its nearest neighbours, with a line that is darker the heavier the link. A link between two real groups would be a bridge, in coral. The number of neighbours is for you to set.")}</p>
          <Quiz question={tr(`Avec ${NB} voisins, quelle part du poids du graphe relie le disque à l’anneau ?`, `With ${NB} neighbours, what share of the weight of the graph links the disk to the ring?`)}
            options={[tr("environ 10 %", "about 10%"), tr("environ 1 %", "about 1%"), tr("aucune", "none")]} right={right2}
            onAnswer={() => { guess("graph"); setNeighbours2(NB); }}
            why={tr(`Aucune : le disque est isolé de l’anneau par un espace vide, aucun des ${NB - 1} plus proches voisins d’un point ne lui est étranger. Le graphe forme ${linked.pieces} morceaux, un par groupe.`, `None: the disk is set apart from the ring by an empty space, none of the ${NB - 1} nearest neighbours of a point is foreign to it. The graph forms ${linked.pieces} pieces, one per group.`)} />
          <Do>
            <Choice question={NEIGHBOURS_Q} value={neighbours2} options={FEW_OPTIONS} onChange={setNeighbours2} />
          </Do>
          <See>{linksReading({ neighbours: neighbours2, pieces: here2.pieces, groups: k, cross: here2.cross })}</See>
        </Step>

        <Step title={tr("Les valeurs propres comptent les morceaux", "The eigenvalues count the pieces")}
          keep={guessed.spectrum ? tr("à chaque graphe, on associe une matrice, son Laplacien. Ses plus petites valeurs propres sont presque nulles autant de fois que le graphe a de morceaux séparés, et leurs vecteurs propres disent quel point est dans quel morceau.", "to each graph is associated a matrix, its Laplacian. Its smallest eigenvalues are almost null as many times as the graph has separate pieces, and their eigenvectors say which point is in which piece.") : undefined}>
          <p>{tr("Les barres sont les dix plus petites valeurs propres du Laplacien du graphe ; en vert, celles qui sont presque nulles. Au-dessous, chaque point est placé selon ses deux premières coordonnées sur les vecteurs propres : les points d’un même groupe se retrouvent ensemble.", "The bars are the ten smallest eigenvalues of the graph's Laplacian; in green, those that are almost null. Below, each point is placed by its first two coordinates on the eigenvectors: the points of the same group end up together.")}</p>
          <Quiz question={tr("Sur trois groupes ronds bien séparés, combien de valeurs propres sont presque nulles ?", "On three well separated round groups, how many eigenvalues are almost null?")}
            options={["1", "2", "3"]} right={right3}
            onAnswer={() => { guess("spectrum"); setShape3("blobs"); }}
            why={tr(`${nearZero(blobs.values)}, comme le graphe a de morceaux (${blobs.pieces}) : la suivante vaut ${num(blobs.values[nearZero(blobs.values)], 3)}, bien au-dessus.`, `${nearZero(blobs.values)}, as many as the graph has pieces (${blobs.pieces}): the next one is ${num(blobs.values[nearZero(blobs.values)], 3)}, well above.`)} />
          <Do>
            <Choice question={SHAPE_Q} value={shape3} options={SHAPE_OPTIONS} onChange={setShape3} />
          </Do>
          <See>{spectrumReading({ near: nearZero(here3.values), groups: groupsIn(shape3), suggested: here3.suggested })}</See>
        </Step>

        <Step title={tr("k-means, mais sur les vecteurs propres", "k-means, but on the eigenvectors")}
          keep={guessed.cut ? tr("le clustering spectral est k-means, lancé non sur les points mais sur leurs coordonnées sur les vecteurs propres. Dans cet espace, les groupes sont des tas, et k-means les trouve.", "spectral clustering is k-means, run not on the points but on their coordinates on the eigenvectors. In this space, the groups are lumps, and k-means finds them.") : undefined}>
          <p>{tr("Dans l’espace des vecteurs propres, le disque et l’anneau sont deux tas. On y lance k-means, puis on rend à chaque point sa couleur sur le plan d’origine.", "In the space of the eigenvectors, the disk and the ring are two lumps. k-means is run there, then each point gets its colour back on the original plane.")}</p>
          <Quiz question={tr("Sur le disque et l’anneau, le clustering spectral regroupe bien…", "On the disk and the ring, spectral clustering groups rightly…")}
            options={[percent(rings.plain), tr("environ 80 %", "about 80%"), tr("tous les points", "all the points")]} right={right4}
            onAnswer={() => { guess("cut"); setMethod4("spectral"); }}
            why={tr(`${percent(rings.right)} : la même méthode que k-means, qui réussissait à ${percent(rings.plain)}, mais sur des coordonnées où chaque groupe forme un tas.`, `${percent(rings.right)}: the same method as k-means, which succeeded at ${percent(rings.plain)}, but on coordinates where each group forms a lump.`)} />
          <Do>
            <Choice question={METHOD_Q} value={method4} options={METHOD_OPTIONS} onChange={setMethod4} />
          </Do>
          <See>{method4 === "plain"
            ? tr(`k-means sur les points regroupe bien ${percent(here4.plain)} d’entre eux.`, `k-means on the points groups ${percent(here4.plain)} of them rightly.`)
            : partitionReading({ right: here4.right, plain: here4.plain, neighbours: NB, pieces: linked.pieces, groups: k, asked: k })}</See>
        </Step>

        <Step title={tr("Trop peu, ou trop de voisins", "Too few, or too many neighbours")}
          keep={guessed.many ? tr("le nombre de voisins fait le graphe. Trop peu, il se défait en îlots ; trop, des liens traversent d’un groupe à l’autre. Il se règle en regardant le graphe, pas le score.", "the number of neighbours makes the graph. Too few, it falls apart into islands; too many, links cross from one group to the other. It is set by looking at the graph, not the score.") : undefined}>
          <p>{tr("Tout dépend du graphe, donc du nombre de voisins. Les points sont ici colorés par les groupes que trouve le spectral, et les ponts en corail.", "Everything depends on the graph, hence on the number of neighbours. The points here are coloured by the groups spectral clustering finds, and the bridges in coral.")}</p>
          <Quiz question={tr("Avec 40 voisins, le clustering spectral regroupe bien, sur le disque et l’anneau…", "With 40 neighbours, spectral clustering groups rightly, on the disk and the ring…")}
            options={[tr("presque tous les points", "nearly all the points"), tr("environ 80 %", "about 80%"), tr("à peine plus de la moitié", "barely more than half")]} right={right5}
            onAnswer={() => { guess("many"); setNeighbours5(40); }}
            why={tr(`${percent(many.right)} : ${percent(graphRun("rings", 40).cross, 1)} du poids relie maintenant le disque à l’anneau. Avec 3 voisins, c’est l’inverse : le graphe se défait en ${graphRun("rings", 3).pieces} morceaux et ${percent(few.right)} seulement des points sont bien regroupés.`, `${percent(many.right)}: ${percent(graphRun("rings", 40).cross, 1)} of the weight now joins the disk to the ring. With 3 neighbours it is the other way round: the graph falls apart into ${graphRun("rings", 3).pieces} pieces and only ${percent(few.right)} of the points are rightly grouped.`)} />
          <Do>
            <Choice question={NEIGHBOURS_Q} value={neighbours5} options={FEW_OPTIONS} onChange={setNeighbours5} />
          </Do>
          <See>{partitionReading({ right: here5.right, plain: here5.plain, neighbours: neighbours5, pieces: graph5.pieces, groups: k, asked: k })}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Vos groupes sont deux croissants imbriqués. Que choisir ?", "Your groups are two interlocking crescents. What to choose?"),
          options: [tr("Le clustering spectral : il suit la forme par les voisins", "Spectral clustering: it follows the shape through the neighbours"), tr("k-means : il est plus rapide", "k-means: it is faster")], right: 0,
          why: tr(`Le spectral retrouve ${percent(crescents.right)} des points, k-means ${percent(crescents.plain)}.`, `Spectral clustering finds ${percent(crescents.right)} of the points, k-means ${percent(crescents.plain)}.`),
        },
        {
          question: tr("Le graphe se défait en 12 morceaux au lieu de 2. Que changer ?", "The graph falls apart into 12 pieces instead of 2. What to change?"),
          options: [tr("Augmenter le nombre de voisins", "Increase the number of neighbours"), tr("Le diminuer", "Decrease it")], right: 0,
          why: tr(`Avec 3 voisins, ${graphRun("rings", 3).pieces} morceaux et ${percent(few.right)} de points bien regroupés ; avec ${NB}, ${linked.pieces} morceaux et ${percent(rings.right)}.`, `With 3 neighbours, ${graphRun("rings", 3).pieces} pieces and ${percent(few.right)} of the points rightly grouped; with ${NB}, ${linked.pieces} pieces and ${percent(rings.right)}.`),
        },
        {
          question: tr("Vos groupes sont trois boules bien séparées. Le spectral apporte-t-il quelque chose ?", "Your groups are three well separated balls. Does spectral clustering bring anything?"),
          options: [tr("Rien de plus que k-means, et il coûte plus", "Nothing more than k-means, and it costs more"), tr("Beaucoup : il retrouve plus de points", "A lot: it finds more points")], right: 0,
          why: tr(`Les deux retrouvent ${percent(cutRun("blobs", NB, 3).right)} des points : sur des boules, la distance au centre suffit.`, `Both find ${percent(cutRun("blobs", NB, 3).right)} of the points: on balls, the distance to a centre is enough.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("k-means ne trouve que des boules ; le clustering spectral reconnaît un groupe à ce qu’on passe d’un point à l’autre, de voisin en voisin, sans le quitter.", "k-means only finds balls; spectral clustering recognises a group by the fact that you move from one point to another, from neighbour to neighbour, without leaving it.")}</li>
          <li>{tr("On relie chaque point à ses plus proches voisins ; les plus petites valeurs propres du Laplacien du graphe comptent ses morceaux presque séparés.", "Each point is linked to its nearest neighbours; the smallest eigenvalues of the graph's Laplacian count its nearly separate pieces.")}</li>
          <li>{tr("On lance k-means sur les coordonnées des points sur les premiers vecteurs propres : dans cet espace, les groupes sont des tas.", "k-means is run on the coordinates of the points on the first eigenvectors: in this space, the groups are lumps.")}</li>
          <li>{tr("Le nombre de voisins fait le graphe : trop peu, il se défait en îlots ; trop, des ponts relient les groupes. Sur des boules, k-means suffit.", "The number of neighbours makes the graph: too few, it falls apart into islands; too many, bridges link the groups. On balls, k-means is enough.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots, les grandeurs en direct, et le calcul à la main", "The idea in words, the quantities live, and the calculation by hand")}</summary>
          <Deeper />
        </details>
      </div>
    </>
  );
}
