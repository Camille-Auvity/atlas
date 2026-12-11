import { GROUP_COLORS } from "../../components/lab/view";

/** The colour of the i-th point, by the group it is in. */
export const groupColour = (labels: number[]) => (i: number): string => GROUP_COLORS[labels[i] % GROUP_COLORS.length];
