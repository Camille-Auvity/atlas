import type { MarginLoss, ProbabilityLoss, RegressionLoss } from "../../lib/demos/losses";
import { AMBER, CORAL, MINT, SKY, TEXT } from "./view";

// One colour for each loss, kept from chart to chart: the square is always coral.
export const LINE_COLORS: Record<RegressionLoss, string> = { squared: CORAL, absolute: MINT, huber: AMBER };
export const MARGIN_COLORS: Record<MarginLoss, string> = { zeroOne: TEXT, logistic: SKY, hinge: MINT, squared: CORAL };
export const PROBABILITY_COLORS: Record<ProbabilityLoss, string> = { cross: SKY, squared: CORAL };
