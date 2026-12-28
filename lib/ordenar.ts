import type { Producto } from "./tipos.ts";

export const MAXIMO = 10;

const normal = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const palabras = (s: string): string[] => normal(s).match(/[a-z]+|\d+/g) ?? [];
const VACIAS = new Set(["de", "del", "con", "para", "el", "la", "en", "un", "und", "unidades", "y", "x",
  "que", "pack", "caja", "bolsa", "botella", "kg", "g", "gr", "l", "lt", "ml", "cc"]);
/** Palabras que distinguen variantes: si una la tiene y la otra no, no es el mismo producto. */
const VARIANTES = ["entera", "descremada", "semidescremada", "sin", "light", "zero", "integral", "polvo",
  "liquido", "descafeinado", "chocolate", "frutilla", "vainilla", "suavizante", "grado"];

/**
 * Deja sólo lo que calza con lo buscado (las tiendas cuelan publicidad de otra cosa), primero lo que
 * empieza con la palabra buscada y luego por precio por kilo, litro o unidad.
 */
export function ordenar(productos: Producto[], q: string, maximo = MAXIMO): Producto[] {
  const buscadas = palabras(q).filter((p) => !VACIAS.has(p)).map((p) => (p.length > 3 ? p.replace(/(es|s)$/, "") : p));
  if (!buscadas.length) return productos.slice(0, maximo);
  const calzan = productos.filter((p) => {
    const suyas = palabras(`${p.nombre} ${p.marca}`);
    return buscadas.every((b) => suyas.some((s) => s.startsWith(b)));
  });
  // Si nada calza (un sinónimo, un error de tipeo), se respeta lo que respondió la tienda.
  if (!calzan.length) return productos.slice(0, maximo);
  const cercania = (p: Producto) => (palabras(p.nombre)[0]?.startsWith(buscadas[0]) ? 0 : 1);
  return calzan
    .sort((a, b) =>
      Number(!a.disponible) - Number(!b.disponible) || cercania(a) - cercania(b) ||
      (a.precioUnidad?.unidad ?? "~").localeCompare(b.precioUnidad?.unidad ?? "~") ||
      (a.precioUnidad?.valor ?? a.precio) - (b.precioUnidad?.valor ?? b.precio))
    .slice(0, maximo);
}

const contenido = (p: Producto) => (p.precioUnidad ? p.precio / p.precioUnidad.valor : 0);

function parecido(a: Producto, b: Producto): number {
  const marca = normal(a.marca || b.marca).trim();
  if (!marca || ![a, b].every((p) => normal(`${p.marca} ${p.nombre}`).includes(marca))) return 0;
  if (a.precioUnidad?.unidad !== b.precioUnidad?.unidad || !contenido(a)) return 0;
  if (Math.abs(contenido(a) / contenido(b) - 1) > 0.02) return 0;
  const propias = (p: Producto) =>
    new Set(palabras(p.nombre).filter((x) => !VACIAS.has(x) && !/^\d+$/.test(x) && !palabras(marca).includes(x)));
  const [x, y] = [propias(a), propias(b)];
  if (VARIANTES.some((v) => x.has(v) !== y.has(v))) return 0;
  const comunes = [...x].filter((p) => y.has(p)).length;
  return comunes / (x.size + y.size - comunes || 1);
}

/** Mismo producto en ambos súper: misma marca, mismo contenido y nombres muy parecidos. */
export function emparejar(lider: Producto[], jumbo: Producto[]) {
  const candidatos = lider
    .flatMap((l) => jumbo.map((j) => ({ lider: l, jumbo: j, nota: parecido(l, j) })))
    .filter((c) => c.nota >= 0.6 && c.lider.disponible && c.jumbo.disponible)
    .sort((a, b) => b.nota - a.nota);
  const usados = new Set<Producto>();
  return candidatos.filter((c) => {
    if (usados.has(c.lider) || usados.has(c.jumbo)) return false;
    usados.add(c.lider).add(c.jumbo);
    return true;
  });
}
