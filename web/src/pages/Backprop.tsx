import { useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { AlongWeight, BackDiagram } from "../components/lab/backCharts";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { LogLines } from "../components/lab/descentCharts";
import { Legend } from "../components/lab/lossCharts";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { BACK_CHALLENGES, BROKEN, RATES, right, run, type BackChallenge, type BackKnobs } from "../lib/challenges/backprop";
import {
  BATCH, COURSE_NET, cost, EPOCHS, HIDDEN, measured, moved, POINTS, read, walk, WEIGHTS, type Walk, type Weight,
} from "../lib/demos/backprop";
import { fr, powers } from "../lib/format";
import { backwardReading, costReading, weightReading } from "../lib/readings";
import { timesText } from "../lib/times";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "walk", name: "Remonter l’erreur" }, { id: "weight", name: "Un poids à la loupe" }, { id: "cost", name: "Ce que ça coûte" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  walk: "Le réseau à deux neurones du cours. Après le passage avant, faites remonter l’erreur une étape à la fois, et changez l’observation.",
  weight: "Choisissez un poids et déplacez-le seul : la courbe montre la perte. La droite en tirets porte la pente que donne la rétropropagation.",
  cost: "Pour descendre, il faut la pente de tous les poids. Comparez la rétropropagation avec la mesure d’un poids après l’autre.",
};

const STEP = "À quelle étape en est le calcul ?";
const FIRST = "Que vaut x₁ ?";
const SECOND = "Que vaut x₂ ?";
const WANTED = "Quelle réponse attendait-on ?";
const WHICH = "Quel poids regarder ?";
const MOVE = "Où placer ce poids ?";
const WIDE = "Combien de neurones par couche ?";
const DEEP = "Combien de couches cachées ?";

/** The forward pass, then the four stages of the way back. */
const STEPS = 5;
const LABELS: Record<Weight, string> = { w11: "w₁₁", w12: "w₁₂", w21: "w₂₁", w22: "w₂₂", b1: "b₁", b2: "b₂", v1: "v₁", v2: "v₂", c: "c" };
const OPTIONS = WEIGHTS.map((name): [Weight, string] => [name, LABELS[name]]);
const WIDTHS = [2, 8, 32, 128, 512];
const DEPTHS = [1, 2, 4, 8];
const INPUTS = 20;
const OPENING = { step: 0, x1: 1, x2: 2, y: 2, name: "w22" as Weight, shift: 0, width: 8, depth: 2 };

/** A setting, without needless zeros. */
const plain = (v: number) => String(Math.round(v * 1000) / 1000).replace(".", ",").replace("-", "−");
/** The same number inside a calculation, in brackets when negative. */
const n = (v: number) => (v < 0 ? `(${plain(v)})` : plain(v));
/**
 * A difference of two losses is never quite zero where nothing moves, least of
 * all at a corner. No slope the settings can reach is this small without being zero.
 */
const clean = (v: number) => (Math.abs(v) < 1e-4 ? 0 : v);
const whole = (v: number) => (v < 1e9 ? Math.round(v).toLocaleString("fr-FR") : powers(v));

type Row = [name: string, calculation: string, result: number];

/** The calculations of one step, on the observation shown. */
function rows(step: number, x: number[], y: number, pass: Walk): Row[] {
  const [first, last] = COURSE_NET;
  const sum = (j: number) => `${n(first.b[j])} + ${n(first.w[j][0])} × ${n(x[0])} + ${n(first.w[j][1])} × ${n(x[1])}`;
  if (step === 0) {
    return [
      ["z₁", sum(0), pass.z[0]],
      ["h₁", "max(0, z₁)", pass.h[0]],
      ["z₂", sum(1), pass.z[1]],
      ["h₂", "max(0, z₂)", pass.h[1]],
      ["ŷ", `${n(last.b[0])} + ${n(last.w[0][0])} × ${n(pass.h[0])} + ${n(last.w[0][1])} × ${n(pass.h[1])}`, pass.output],
    ];
  }
  if (step === 1) {
    return [["erreur", `${n(pass.output)} − ${n(y)}`, pass.error], ["perte", `½ × ${n(pass.error)}²`, pass.loss]];
  }
  if (step === 2) {
    return [
      ["pente sur v₁", `${n(pass.error)} × ${n(pass.h[0])}`, pass.slope.v1],
      ["pente sur v₂", `${n(pass.error)} × ${n(pass.h[1])}`, pass.slope.v2],
      ["pente sur c", `${n(pass.error)} × 1`, pass.slope.c],
    ];
  }
  if (step === 3) {
    return [0, 1].map((j): Row => [`erreur au neurone ${j + 1}`, `${n(pass.error)} × ${n(last.w[0][j])} × ${pass.z[j] > 0 ? 1 : 0}`, pass.reaching[j]]);
  }
  return [0, 1].flatMap((j): Row[] => [
    [`pente sur w${"₁₂"[j]}₁`, `${n(pass.reaching[j])} × ${n(x[0])}`, pass.slope[j === 0 ? "w11" : "w21"]],
    [`pente sur w${"₁₂"[j]}₂`, `${n(pass.reaching[j])} × ${n(x[1])}`, pass.slope[j === 0 ? "w12" : "w22"]],
    [`pente sur b${"₁₂"[j]}`, `${n(pass.reaching[j])} × 1`, pass.slope[j === 0 ? "b1" : "b2"]],
  ]);
}

/** The error that reaches the neuron of a weight, and what entered through that weight. */
function factors(name: Weight, x: number[], pass: Walk): [reaching: number, entered: number] {
  if (name === "c") return [pass.error, 1];
  if (name === "v1" || name === "v2") return [pass.error, pass.h[name === "v1" ? 0 : 1]];
  const j = name === "w11" || name === "w12" || name === "b1" ? 0 : 1;
  return [pass.reaching[j], name === "b1" || name === "b2" ? 1 : x[name === "w11" || name === "w21" ? 0 : 1]];
}

/** The picture of a broken backward pass: its loss along the epochs, beside the right calculation. */
function Challenged({ challenge, knobs }: { challenge: BackChallenge; knobs: BackKnobs }): JSX.Element {
  return (
    <>
      <LogLines xName="époques" span={EPOCHS} label="La perte au fil des époques, avec votre retour et avec le calcul juste"
        series={[
          { name: "vous", color: CORAL, values: run(challenge.id, knobs).losses },
          { name: "juste", color: MINT, values: right(challenge.id, knobs.rate).losses, dashed: true },
        ]} />
      <Legend entries={[[CORAL, "votre retour"], [MINT, "le calcul juste au même pas (tirets)"]]} />
      <p className="muted small-text">
        {POINTS.length} points en forme de V, une entrée, {HIDDEN} neurones ReLU, {EPOCHS} époques par mini-lots de {BATCH}. La perte, ½ (ŷ − y)² en moyenne, est tracée en échelle logarithmique.
        La vérification compare, au deuxième mini-lot, les pentes utilisées avec celles mesurées en bougeant chaque nombre du réseau d’un millionième.
      </p>
    </>
  );
}

export default function Backprop(): JSX.Element {
  useDocumentTitle("Atlas — Rétropropagation");

  const [part, setPart] = useState<Part>("walk");
  const [step, setStep] = useState(OPENING.step);
  const [x1, setX1] = useState(OPENING.x1);
  const [x2, setX2] = useState(OPENING.x2);
  const [y, setY] = useState(OPENING.y);
  const [name, setName] = useState<Weight>(OPENING.name);
  const [shift, setShift] = useState(OPENING.shift);
  const [width, setWidth] = useState(OPENING.width);
  const [depth, setDepth] = useState(OPENING.depth);
  const [broken, setBroken] = useState(() => untouched(BACK_CHALLENGES));

  const x = [x1, x2];
  const here = walk(COURSE_NET, x, y);
  const net = moved(COURSE_NET, name, shift);
  const there = walk(net, x, y);
  const counted = cost(INPUTS, width, depth);
  const ratio = counted.oneByOne / (counted.forward + counted.backward);

  const result = () => {
    if (part === "walk") {
      const headline: [string, string] = step === 0 ? ["La réponse du réseau, ŷ", fr(here.output)]
        : step === 1 ? ["L’erreur en sortie, ŷ − y", fr(here.error)]
        : step === 2 ? ["La pente sur v₂", fr(here.slope.v2)]
        : step === 3 ? ["L’erreur arrivée au neurone 2", fr(here.reaching[1])]
        : ["Pentes nulles", `${Object.values(here.slope).filter((v) => v === 0).length} sur ${WEIGHTS.length}`];
      return <ResultCard wide headline={headline} reading={backwardReading({ step, pass: here })} figures={[["Réponse attendue", fr(y)], ["Perte, ½ (ŷ − y)²", fr(here.loss)]]} />;
    }
    if (part === "weight") {
      const slope = there.slope[name];
      const nudged = clean(measured(net, x, y, name));
      return (
        <ResultCard wide headline={["La pente par rétropropagation", fr(slope)]} reading={weightReading({ slope, measured: nudged })}
          figures={[["Mesurée en bougeant le poids", fr(nudged)], [`Le poids ${LABELS[name]} vaut`, fr(read(net, name), 1)], ["Perte ici", fr(there.loss)]]} />
      );
    }
    return (
      <ResultCard wide headline={["Un poids à la fois, face à la rétropropagation", `${whole(ratio)} fois plus`]} reading={costReading({ ratio })}
        figures={[
          ["Nombres à corriger", whole(counted.parameters)],
          ["Rétropropagation", whole(counted.forward + counted.backward)],
          ["Un poids à la fois", whole(counted.oneByOne)],
          ["Le retour, en passages avant", fr(counted.backward / counted.forward, 1)],
        ]} />
    );
  };

  const chart = () => {
    if (part === "walk") {
      return (
        <>
          <BackDiagram x={x} pass={here} step={step} label="Le réseau du cours sur cette observation, avec ce que le retour a déjà atteint" />
          <Legend entries={[[MINT, "à l’aller : les valeurs"], [AMBER, "au retour : les erreurs et les pentes"]]} />
          <ul className="calc" aria-label="Le calcul de cette étape">
            {rows(step, x, y, here).map(([what, how, found]) => <li key={what}><b>{what}</b> = <span>{how}</span> = <b>{fr(found)}</b></li>)}
          </ul>
          <p className="muted small-text">L’aller refait la fiche voisine : <Link to="/propagation-avant">le passage avant en détail</Link>.</p>
        </>
      );
    }
    if (part === "weight") {
      return (
        <>
          <AlongWeight name={name} shift={shift} x={x} y={y} slope={there.slope[name]} label="Sur le réseau du cours, la perte selon ce poids, et la pente à l’endroit choisi" />
          <Legend entries={[[MINT, "la perte"], [AMBER, "la pente par rétropropagation (tirets)"]]} />
          <p className="muted small-text">
            L’observation est celle de la première partie : x₁ = {plain(x1)}, x₂ = {plain(x2)}, réponse attendue {plain(y)}. Dans le nom d’un poids caché, le premier chiffre est le neurone et le second l’entrée : w₂₁ va de x₁ au neurone 2. v₁ et v₂ vont des neurones à la sortie ; b₁, b₂ et c sont les biais.
            La mesure bouge le poids d’un millionième de chaque côté et divise l’écart des deux pertes par la distance.
          </p>
        </>
      );
    }
    const counts = WIDTHS.map((w) => cost(INPUTS, w, depth));
    return (
      <>
        <LogLines xName="neurones par couche" span={WIDTHS.length - 1} floor={10} ceiling={1e15} count={WIDTHS.indexOf(width)}
          ticks={WIDTHS.map((w, i) => [i, String(w)])} label="Les multiplications selon la largeur du réseau, pour les deux façons d’obtenir toutes les pentes"
          series={[
            { name: "un par un", color: CORAL, values: counts.map((c) => c.oneByOne) },
            { name: "retour", color: MINT, values: counts.map((c) => c.forward + c.backward) },
          ]} />
        <Legend entries={[[CORAL, "un poids à la fois"], [MINT, "rétropropagation : un aller et un retour"]]} />
        <p className="muted small-text">
          Réseau de {INPUTS} entrées et une sortie, pour une observation ; seules les multiplications sont comptées. Un passage avant en fait une par poids.
          Un poids à la fois : un passage avant pour partir, puis un de plus par nombre bougé d’un seul côté ; le bouger des deux côtés coûterait le double.
        </p>
      </>
    );
  };

  const observation = (
    <>
      <Slider question={FIRST} value={x1} output={plain(x1)} min={-2} max={2} step={0.5} ends={["−2", "2"]} onChange={setX1} />
      <Slider question={SECOND} value={x2} output={plain(x2)} min={-2} max={2} step={0.5} ends={["−2", "2"]} onChange={setX2} />
      <Slider question={WANTED} value={y} output={plain(y)} min={-2} max={4} step={0.5} ends={["−2", "4"]} onChange={setY} />
    </>
  );

  const controls = () => {
    if (part === "walk") {
      return (
        <>
          <Slider question={STEP} value={step} output={`${step + 1} sur ${STEPS}`} min={0} max={STEPS - 1} ends={["l’aller", "fin du retour"]} onChange={setStep} />
          <button type="button" className="btn small" disabled={step === STEPS - 1} onClick={() => setStep(step + 1)}>Étape suivante</button>
          {observation}
          <button type="button" className="btn small" onClick={() => { setStep(OPENING.step); setX1(OPENING.x1); setX2(OPENING.x2); setY(OPENING.y); }}>Réinitialiser</button>
        </>
      );
    }
    if (part === "weight") {
      return (
        <>
          <Choice question={WHICH} value={name} options={OPTIONS} onChange={(next) => { setName(next); setShift(0); }} />
          <Slider question={MOVE} value={shift} output={`${LABELS[name]} = ${plain(read(net, name))}`} min={-3} max={3} step={0.1} ends={["plus bas", "plus haut"]} onChange={setShift} />
          <button type="button" className="btn small" onClick={() => setShift(0)}>Revenir à la valeur du cours</button>
        </>
      );
    }
    return (
      <>
        <Slider question={WIDE} value={WIDTHS.indexOf(width)} output={String(width)} min={0} max={WIDTHS.length - 1} ends={["2", "512"]} onChange={(i) => setWidth(WIDTHS[i])} />
        <Slider question={DEEP} value={DEPTHS.indexOf(depth)} output={String(depth)} min={0} max={DEPTHS.length - 1} ends={["1", "8"]} onChange={(i) => setDepth(DEPTHS[i])} />
      </>
    );
  };

  return (
    <ThreeMoments to="/retropropagation" title="Rétropropagation"
      lead="Comment l’erreur remonte un réseau et dit à chaque poids dans quel sens bouger."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={BACK_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.id === "slope" && (
                <Choice question="Par quoi multiplier l’erreur qui traverse un neurone ?" value={knobs.through}
                  options={[["nothing", "par rien"], ["value", "par g(z)"], ["slope", "par g′(z)"]]} onChange={(through) => set({ through })} />
              )}
              {challenge.id === "early" && (
                <Choice question="Quand corriger les poids de sortie ?" value={knobs.when}
                  options={[["early", "dès que leur pente est connue"], ["after", "après tout le retour"]]} onChange={(when) => set({ when })} />
              )}
              {challenge.id === "reset" && (
                <Choice question="Quand remettre les pentes à zéro ?" value={knobs.reset}
                  options={[["never", "jamais"], ["epoch", "à chaque époque"], ["batch", "à chaque mini-lot"]]} onChange={(reset) => set({ reset })} />
              )}
              <Slider question="Quelle taille de pas ?" value={RATES.indexOf(knobs.rate)} output={`η = ${plain(knobs.rate)}`} min={0} max={RATES.length - 1} ends={["petit", "grand"]} onChange={(i) => set({ rate: RATES[i] })} />
            </>
          )} />
      )}
      course={() => {
        const slides = walk(COURSE_NET, [1, 2], 2);
        const corner = moved(COURSE_NET, "b1", 0.5);
        const [reaching, entered] = factors(name, x, there);
        const sizes = [8, 128, 512].map((w) => ({ w, ...cost(INPUTS, w, 2) }));
        const shares = WIDTHS.flatMap((w) => DEPTHS.map((d) => { const c = cost(INPUTS, w, d); return c.backward / c.forward; }));
        const epoch = run("reset", { ...BROKEN.reset, reset: "epoch" }).late;
        const good = right("reset", BROKEN.reset.rate).late;
        const hand: Row[] = [2, 4].flatMap((at) => rows(at, [1, 2], 2, slides)).map(([what, how, found]) => [what.replace("pente sur ", ""), how, found]);
        return (
          <CourseSheet
            retain={[
              "Le passage avant calcule et garde les valeurs ; le retour les réutilise.",
              "La pente d’un poids, c’est l’erreur arrivée à son neurone multipliée par ce qui est entré par ce poids.",
              "Un seul retour donne la pente de tous les poids, pour environ le coût de deux passages avant.",
              "Un retour écrit à la main se vérifie en bougeant les poids : une perte qui descend ne prouve rien.",
            ]}
            source={<>Source : Introduction to Machine Learning, séance 5 : la règle de la chaîne, le passage avant qui garde ses valeurs, l’erreur qui remonte, le neurone éteint qui n’apprend rien et la boucle d’apprentissage. La méthode a été popularisée par l’article de Rumelhart, Hinton et Williams, 1986. La vérification en bougeant les poids, le compte des multiplications, le coude de la ReLU en 0, zero_grad et les trois erreurs vont au-delà des diapositives. Points simulés pour la fiche, réseaux entraînés en JavaScript dans votre navigateur. Voir aussi{" "}
              <Link to="/neurone">le neurone seul</Link> · <Link to="/propagation-avant">la propagation avant</Link> · <Link to="/reseau-de-neurones">le réseau de neurones</Link> · <Link to="/fonctions-activation">les fonctions d’activation</Link> · <Link to="/descente-de-gradient">la descente de gradient</Link></>}>
            <section>
              <h2>L'idée en mots simples</h2>
              <p>Le réseau répond, on mesure son erreur. La rétropropagation fait remonter cette erreur de la sortie vers les entrées, et dit à chaque poids de combien la perte changerait s’il bougeait un peu.</p>
              <p>C’est la règle de la chaîne : on multiplie les pentes rencontrées sur le chemin, depuis la perte jusqu’au poids, en réutilisant ce que le passage avant a calculé.</p>
              <p>Le retour ne change aucun poids. C’est la descente, SGD ou Adam, qui fait ensuite un pas contre ces pentes.</p>
            </section>
            <section>
              <h2>La formule, en direct</h2>
              <p>Avec le poids de la partie « Un poids à la loupe » : ici {LABELS[name]}.</p>
              <div className="formula panel">
                <Term expr={<>δ</>} name="l’erreur arrivée au neurone" value={fr(reaching)} color={AMBER} />
                <span>×</span>
                <Term expr={<>e</>} name="ce qui est entré par ce poids" value={fr(entered)} color={MINT} />
                <span>=</span>
                <Term expr={<>∂ℓ/∂w</>} name="la pente de ce poids" value={fr(there.slope[name])} color={TEXT} />
              </div>
              <p>En sortie, δ vaut l’erreur ŷ − y. À un neurone caché, δ = (ŷ − y) × v × g′(z) : l’erreur de la sortie, le poids qui l’y relie, et la pente de sa fonction. Pour un biais, ce qui entre vaut 1.</p>
            </section>
            <section>
              <h2>Refaire le calcul à la main</h2>
              <p>L’exemple de la séance 5 : x = (1 ; 2), y = 2. Le passage avant donne ŷ = {fr(slides.output, 1)}, l’erreur vaut {fr(slides.error, 1)}, et le neurone 1 est éteint. La fiche Réseau de neurones montre ensuite <Link to="/reseau-de-neurones">un pas de descente sur le même exemple</Link>.</p>
              <div className="panel hand">
                <table className="fit" aria-label="Le retour sur l’exemple du cours">
                  <thead><tr><th scope="col">poids</th><th scope="col">calcul</th><th scope="col">pente</th></tr></thead>
                  <tbody>{hand.map(([what, how, found]) => <tr key={what}><th scope="row">{what}</th><td>{how}</td><td>{fr(found)}</td></tr>)}</tbody>
                </table>
              </div>
            </section>
            <section>
              <h2>Pourquoi un seul retour suffit</h2>
              <p>L’erreur arrivée à un neurone sert à tous les poids qui y entrent, puis à tous les neurones d’avant : elle n’est calculée qu’une fois.</p>
              <div className="panel hand">
                <table className="fit" aria-label="Ce que coûtent toutes les pentes">
                  <thead><tr><th scope="col">neurones par couche</th><th scope="col">aller et retour</th><th scope="col">un poids à la fois</th></tr></thead>
                  <tbody>{sizes.map((s) => <tr key={s.w}><th scope="row">{s.w}</th><td>{whole(s.forward + s.backward)}</td><td>{whole(s.oneByOne)}</td></tr>)}</tbody>
                </table>
              </div>
              <p className="muted small-text">Multiplications pour une observation, avec {INPUTS} entrées et deux couches cachées.</p>
              <p>La diapositive annonce la pente de tous les poids « pour environ le coût de deux passages avant » (traduit de l’anglais). Sur les réseaux de la troisième partie, en multiplications, le retour seul coûte de {fr(Math.min(...shares), 1)} à {fr(Math.max(...shares), 1)} passages avant, et l’aller avec le retour de {fr(1 + Math.min(...shares), 1)} à {fr(1 + Math.max(...shares), 1)}.</p>
            </section>
            <section>
              <h2>Les pièges</h2>
              <p>Un neurone éteint bloque l’erreur : les poids qui y entrent ne reçoivent rien de cette observation. De même, une entrée nulle ne corrige pas son poids.</p>
              <p>La ReLU a un coude en 0, où sa pente n’est pas définie : au coude b₁ = 1,5, le retour donne {fr(walk(corner, [1, 2], 2).slope.b1)} et la mesure {fr(measured(corner, [1, 2], 2, "b1"))}. Une vérification faite là semble échouer à tort.</p>
              <p>Une perte qui descend ne prouve pas que le retour est juste : en vidant les pentes une fois par époque seulement, la fiche obtient sur ce tirage une perte de {powers(epoch)} contre {powers(good)} avec le calcul juste, soit une perte {timesText(epoch, good)}, avec des pentes fausses. Les restes agissent comme un élan que personne n’a réglé.</p>
              <p>En PyTorch, les pentes s’ajoutent tant qu’on ne les remet pas à zéro : c’est le rôle de zero_grad dans la boucle d’apprentissage.</p>
            </section>
          </CourseSheet>
        );
      }} />
  );
}
