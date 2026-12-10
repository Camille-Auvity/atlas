import type { PatternName } from "./patterns";
import type { MarginLoss, ProbabilityLoss, RegressionLoss } from "../../lib/demos/losses";
import { AMBER, CORAL, MINT, SKY, TEXT } from "./view";

// One colour for each loss, kept from chart to chart: the square is always coral.
export const LINE_COLORS: Record<RegressionLoss, string> = { squared: CORAL, absolute: MINT, huber: AMBER };
export const MARGIN_COLORS: Record<MarginLoss, string> = { zeroOne: TEXT, logistic: SKY, hinge: MINT, squared: CORAL };
export const PROBABILITY_COLORS: Record<ProbabilityLoss, string> = { cross: SKY, squared: CORAL };

// And one pattern for each, kept from chart to chart as well, so that the losses are told apart by more than their colour:
// the square is always solid, and a loss drawn on two charts has the same pattern on both.
export const LINE_PATTERNS: Record<RegressionLoss, PatternName | undefined> = { squared: undefined, absolute: "dashed", huber: "dotted" };
export const MARGIN_PATTERNS: Record<MarginLoss, PatternName | undefined> = { squared: undefined, logistic: "dashed", hinge: "dotted", zeroOne: "dashdot" };
export const PROBABILITY_PATTERNS: Record<ProbabilityLoss, PatternName | undefined> = { squared: undefined, cross: "dashed" };
