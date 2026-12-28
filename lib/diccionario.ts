/** Cómo se dice en la casa y cómo lo escribe cada tienda. */
export type Palabra = { de: string; a: string };

export const normal = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Las que vienen con la app. `de` y `a` son lo que se muestra; `patron`, lo que se reconoce. */
export const BASE: (Palabra & { patron: RegExp; por: string })[] = [
  { de: "yogurt, yoghurt", a: "yogur", patron: /\byog(h?)(o?)urt?(?=s?\b|es\b)/g, por: "yogur" },
  { de: "confort", a: "papel higiénico", patron: /\bconfort\b/g, por: "papel higienico" },
  { de: "nova", a: "toalla de papel", patron: /\btoallas? nova\b|\bnova\b/g, por: "toalla papel" },
  { de: "coca, cocacola", a: "coca cola", patron: /\bcoca[- ]?cola\b|\bcoca\b/g, por: "coca cola" },
  { de: "sin azúcar", a: "zero", patron: /\bsin azucar\b/g, por: "zero" },
  { de: "lava loza", a: "lavaloza", patron: /\blava[- ]?lozas?\b/g, por: "lavaloza" },
  { de: "kleenex", a: "pañuelos", patron: /\bkleenex\b/g, por: "panuelos" },
  { de: "aguacate", a: "palta", patron: /\baguacates?\b/g, por: "palta" },
];

export const unificar = (s: string) => BASE.reduce((t, e) => t.replace(e.patron, e.por), s);

/** Aplica las palabras que agregaron en la casa, sólo cuando aparecen completas. */
export function traducir(q: string, propias: Palabra[]): string {
  let t = ` ${normal(q).trim().replace(/\s+/g, " ")} `;
  // Primero las frases más largas, para que "leche de la roja" gane a "roja".
  for (const p of [...propias].sort((a, b) => b.de.length - a.de.length))
    t = t.split(` ${normal(p.de)} `).join(` ${p.a} `);
  return t.trim();
}
