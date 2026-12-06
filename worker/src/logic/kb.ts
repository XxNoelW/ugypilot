/** Curated citations. Draft pending legal review — the model may not invent sources. */

export type KbEntry = {
  id: string;
  keywords: string[];
  citation: string;
  draft: true;
};

export const KB: KbEntry[] = [
  {
    id: "ptk-lease",
    keywords: ["berlet", "berbeado", "kaucio", "kaució"],
    citation: "Ptk. bérleti szabályok (példa, jogi átvizsgálásra vár)",
    draft: true,
  },
  {
    id: "warranty",
    keywords: ["jotallas", "szavatossag", "garancia"],
    citation: "Jótállás és szavatosság (példa, jogi átvizsgálásra vár)",
    draft: true,
  },
  {
    id: "utility",
    keywords: ["szamla", "villamos", "gazszamla", "dijbeszedo"],
    citation: "Közüzemi számla (példa, jogi átvizsgálásra vár)",
    draft: true,
  },
];

function fold(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

export function citeFor(text: string): KbEntry | null {
  const f = fold(text);
  for (const entry of KB) {
    if (entry.keywords.some((k) => f.includes(fold(k)))) return entry;
  }
  return null;
}
