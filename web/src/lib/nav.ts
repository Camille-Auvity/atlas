export type NavItem = { to: string; label: string; status: "complete" | "cours-leger" };
export type NavSection = { title: string; items: NavItem[] };

export const NAV_SECTIONS: NavSection[] = [
  { title: "Fondations", items: [
    { to: "/pipeline", label: "Pipeline ML", status: "cours-leger" },
  ] },
  { title: "Régression", items: [
    { to: "/regression", label: "Régression linéaire & logistique", status: "cours-leger" },
    { to: "/ridge-lasso", label: "Ridge & LASSO", status: "complete" },
  ] },
  { title: "Arbres", items: [
    { to: "/arbres", label: "Arbres de décision & forêts aléatoires", status: "cours-leger" },
  ] },
  { title: "Réseaux", items: [
    { to: "/descente-de-gradient", label: "Descente de gradient & réseaux de neurones", status: "cours-leger" },
  ] },
  { title: "Non supervisé", items: [
    { to: "/non-supervise", label: "PCA, k-means & détection de régimes", status: "cours-leger" },
  ] },
];
