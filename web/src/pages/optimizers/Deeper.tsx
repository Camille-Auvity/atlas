import { useMemo, type JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, SKY, TEXT } from "../../components/lab/view";
import { gapText } from "../../lib/challenges/optimizers";
import { courseStep, LATE, latest, noisy, slopeAt, tuned, tunedBoth, tunedNoise, uneven, valley } from "../../lib/demos/optimizers";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { byHand, KINDS, MU, NAMES, plain, WHICH } from "./settings";

/** A formula kept on one line. */
const Whole = ({ children }: { children: string }) => <span style={{ whiteSpace: "nowrap" }}>{children}</span>;

/** What lies beyond the lesson: the idea in plain words, the formula live, which optimiser to choose, the calculation by hand, and the pitfalls. */
export function Deeper({ rho, mu }: { rho: number; mu: number }): JSX.Element {
  const surface = valley(rho);
  const eta = courseStep(rho);
  const hand = { sgd: byHand("sgd"), momentum: byHand("momentum"), adam: byHand("adam") };
  const facts = useMemo(() => {
    const round = valley(0.95);
    const [sgd, momentum, adam] = KINDS.map((kind) => tuned(round, kind).steps);
    const adamNoise = [false, true].map((shrinking) => gapText(latest(tunedNoise("adam", 1, shrinking).gaps)));
    const constant = tunedNoise("sgd", 32, false);
    const same = latest(noisy("sgd", { batch: 32, eta: constant.eta, decay: true }));
    return {
      sgd, momentum, adam, adamNoise, constant, same, both: tunedBoth(round).steps,
      roundSgd: tuned(uneven(1), "sgd").steps, roundAdam: tuned(uneven(1), "adam").steps, shrunk: latest(tunedNoise("sgd", 32, true).gaps),
    };
  }, []);

  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("On descend une vallée dans le brouillard, en ne sentant que la pente sous ses pieds. La descente simple fait un pas proportionnel à cette pente, et oublie tout.", "You walk down a valley in the fog, feeling only the slope under your feet. Plain descent takes a step proportional to that slope, and forgets everything.")}</p>
        <p>{tr("Le momentum garde une part de sa vitesse, comme une bille qui roule : ce qui pousse toujours dans le même sens s’accumule, ce qui change de sens se compense.", "Momentum keeps a share of its speed, like a rolling marble: what always pushes the same way builds up, what changes direction cancels out.")}</p>
        <p>{tr("Adam donne à chaque réglage sa propre foulée : il divise la pente récente par sa taille habituelle, si bien qu’une pente énorme et une pente minuscule font avancer à peu près autant.", "Adam gives each parameter its own stride: it divides the recent slope by its usual size, so that a huge slope and a tiny one move you about the same amount.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <p>{tr("La pente g au départ de la vallée, avec les réglages de la leçon.", "The slope g at the start of the valley, with the lesson’s settings.")}</p>
        <div className="formula panel">
          <Term expr={<>g<sub>1</sub></>} name={tr("la pente au départ, sur le premier coefficient", "the slope at the start, on the first coefficient")} value={num(slopeAt(surface, surface.start)[0], 2)} color={SKY} />
          <span>,</span>
          <Term expr={<>η</>} name={tr("la taille du pas", "the step size")} value={plain(eta)} color={AMBER} />
          <span>,</span>
          <Term expr={<>μ</>} name={tr("la part de vitesse gardée", "the share of speed kept")} value={plain(mu)} color={CORAL} />
          <span>,</span>
          <Term expr={<>η / (1 − μ)</>} name={tr("le pas effectif, quand la pente ne change pas", "the effective step, when the slope does not change")} value={plain(eta / (1 - mu))} color={TEXT} />
        </div>
        <p>{tr("Descente simple : θ ← θ − η g.", "Plain descent: θ ← θ − η g.")}</p>
        <p>{tr("Momentum : v ← μ v + g, puis θ ← θ − η v. Si la pente reste la même, v grandit jusqu’à g / (1 − μ).", "Momentum: v ← μ v + g, then θ ← θ − η v. If the slope stays the same, v grows up to g / (1 − μ).")}</p>
        <p>{tr(<>Adam : <Whole>m ← β₁ m + (1 − β₁) g</Whole> et <Whole>s ← β₂ s + (1 − β₂) g²</Whole>, puis <Whole>θ ← θ − η m̂ / (√ŝ + ε)</Whole>, avec <Whole>m̂ = m / (1 − β₁ᵗ)</Whole> et <Whole>ŝ = s / (1 − β₂ᵗ)</Whole> après t pas.</>,
          <>Adam: <Whole>m ← β₁ m + (1 − β₁) g</Whole> and <Whole>s ← β₂ s + (1 − β₂) g²</Whole>, then <Whole>θ ← θ − η m̂ / (√ŝ + ε)</Whole>, with <Whole>m̂ = m / (1 − β₁ᵗ)</Whole> and <Whole>ŝ = s / (1 − β₂ᵗ)</Whole> after t steps.</>)}</p>
        <p className="muted small-text">{tr("θ désigne les réglages du modèle. Les β₁ = 0,9 et β₂ = 0,999 d’Adam sont deux parts de mémoire fixées, sans rapport avec les coefficients d’une régression ; ε = 10⁻⁸ évite de diviser par zéro.", "θ stands for the model’s parameters. Adam’s β₁ = 0.9 and β₂ = 0.999 are two fixed shares of memory, unrelated to a regression’s coefficients; ε = 10⁻⁸ avoids dividing by zero.")}</p>
      </section>
      <section>
        <h2>{tr("Quel optimiseur choisir, et quand", "Which optimizer to choose, and when")}</h2>
        <div className="panel hand">
          <table className="fit words" aria-label={tr("Quel optimiseur choisir, et quand", "Which optimizer to choose, and when")}>
            <thead><tr><th scope="col">{tr("situation", "situation")}</th><th scope="col">{tr("choix", "choice")}</th><th scope="col">{tr("pourquoi", "why")}</th></tr></thead>
            <tbody>{WHICH.map(([situation, choice, why]) => <tr key={situation}><th scope="row">{situation}</th><td>{choice}</td><td>{why}</td></tr>)}</tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr("On cherche le minimum de (θ − 3)², de pente 2 (θ − 3), en partant de θ = 0 avec η = 0,1.", "We look for the minimum of (θ − 3)², with slope 2 (θ − 3), starting from θ = 0 with η = 0.1.")}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Deux pas à la main sur (θ − 3)²", "Two steps by hand on (θ − 3)²")}>
            <thead><tr><th scope="col">{tr("optimiseur", "optimizer")}</th><th scope="col">{tr("θ après 1 pas", "θ after 1 step")}</th><th scope="col">{tr("θ après 2 pas", "θ after 2 steps")}</th></tr></thead>
            <tbody>{KINDS.map((kind) => <tr key={kind}><th scope="row">{NAMES[kind]}</th>{hand[kind].map((v, i) => <td key={i}>{num(v)}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <p>{tr("La pente au départ vaut −6, puis −4,8 après un pas de la descente simple. Le momentum ajoute à cette nouvelle pente 0,9 fois l’ancienne : 0,9 × (−6) − 4,8 = −10,2.", "The slope at the start is −6, then −4.8 after one step of plain descent. Momentum adds to this new slope 0.9 times the old one: 0.9 × (−6) − 4.8 = −10.2.")}</p>
        <p>{tr("Au premier pas d’Adam, m̂ = g et ŝ = g² : il avance donc de η × g / |g|, soit η = 0,1, que la pente vaille 6 ou 6 000.", "At Adam’s first step, m̂ = g and ŝ = g²: it therefore moves by η × g / |g|, that is η = 0.1, whether the slope is 6 or 6,000.")}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "Pitfalls")}</h2>
        <p>{tr(<>Aucun n’est toujours le meilleur : sur le bol rond de la fiche, la descente simple bien réglée arrive en {facts.roundSgd} pas, Adam en {facts.roundAdam}.</>,
          <>None is always the best: on the entry’s round bowl, a well-tuned plain descent gets there in {facts.roundSgd} steps, Adam in {facts.roundAdam}.</>)}</p>
        <p>{tr(<>L’avance d’Adam sur des pentes inégales dépend de leur orientation. Sur la vallée en biais du cours (ρ = 0,95), chacun à son meilleur pas : descente simple {facts.sgd} pas, momentum à {plain(MU)} {facts.momentum}, Adam {facts.adam}, et {facts.both} si l’on règle aussi μ.</>,
          <>Adam’s lead on uneven slopes depends on their orientation. On the course’s slanted valley (ρ = 0.95), each at its best step: plain descent {facts.sgd} steps, momentum at {plain(MU)} {facts.momentum}, Adam {facts.adam}, and {facts.both} if μ is tuned too.</>)}</p>
        <p>{tr("Ajouter du momentum sans toucher au pas revient à le multiplier : sur une vallée calculée sans bruit cela peut aider, avec un exemple par pas cela peut tout faire exploser.", "Adding momentum without touching the step amounts to multiplying it: on a valley computed without noise this can help, with one example per step it can blow everything up.")}</p>
        <p>{tr(<>Adam n’éteint pas le bruit : avec un exemple par pas, chacun à son meilleur départ, son pire écart passe de {facts.adamNoise[0]} à {facts.adamNoise[1]} quand le pas décroît. Le résumé de la séance 5 propose un pas décroissant « ou Adam » : dans cette simulation, Adam gagne lui aussi à voir son pas décroître.</>,
          <>Adam does not switch the noise off: with one example per step, each at its best start, its worst gap goes from {facts.adamNoise[0]} to {facts.adamNoise[1]} when the step shrinks. The session 5 summary suggests a decreasing step “or Adam”: in this simulation, Adam also gains from having its step shrink.</>)}</p>
        <p>{tr(<>Faire décroître le pas oblige à revoir son départ. Avec 32 exemples par pas, au pire des {LATE} dernières époques, la descente simple reste à {gapText(latest(facts.constant.gaps))} à pas constant, à {gapText(facts.same)} si ce même pas décroît, et descend à {gapText(facts.shrunk)} s’il décroît en partant de plus haut.</>,
          <>Shrinking the step means revisiting its starting value. With 32 examples per step, at the worst of the last {LATE} epochs, plain descent stays at {gapText(latest(facts.constant.gaps))} with a constant step, at {gapText(facts.same)} if that same step shrinks, and drops to {gapText(facts.shrunk)} if it shrinks starting from higher up.</>)}</p>
        <p>{tr("Comparer deux optimiseurs avec le même η n’a pas de sens : chacun a le sien. Et sur un réseau, dont la perte a plusieurs vallées, comparez-les sur un échantillon de validation, avec plusieurs graines.", "Comparing two optimizers with the same η makes no sense: each has its own. And on a network, whose loss has several valleys, compare them on a validation sample, with several seeds.")}</p>
      </section>
    </div>
  );
}
