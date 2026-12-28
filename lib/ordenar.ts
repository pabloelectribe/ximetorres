import { normal, unificar } from "./diccionario.ts";
import type { Producto } from "./tipos.ts";

export const MAXIMO = 10;

/** Lo que se le pregunta a la tienda: "confort" trae todo el papel higiénico, no sólo esa marca. */
export const consulta = (q: string) => unificar(normal(q));
const palabras = (s: string): string[] => consulta(s).match(/[a-z]+|\d+/g) ?? [];

/** Envases y formas que van antes del producto: "Barra de chocolate", "Bebida Coca Cola". */
const ANTES = new Set(["pack", "barra", "barras", "tableta", "tabletas", "bebida", "gaseosa"]);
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
  const buscadas = raices(q);
  if (!buscadas.length) return productos.slice(0, maximo);
  // Si ninguno tiene todas las palabras, sólo los que tienen más de ellas.
  const notas = productos.map((p) => aciertos(p, buscadas));
  const mejor = Math.max(0, ...notas);
  // Si nada calza (un sinónimo, un error de tipeo), se respeta lo que respondió la tienda.
  if (!mejor) return productos.slice(0, maximo);
  const cercania = (p: Producto) => {
    const principal = palabras(p.nombre).find((x) => !ANTES.has(x) && !VACIAS.has(x));
    return principal?.startsWith(buscadas[0]) ? 0 : 1;
  };
  let calzan = productos.filter((_, i) => notas[i] === mejor);
  // Si hay varios que SON lo buscado, fuera los que sólo lo mencionan (leche con chocolate).
  const propios = calzan.filter((p) => cercania(p) === 0);
  if (propios.length >= 3) calzan = propios;
  return calzan
    .sort((a, b) =>
      Number(!a.disponible) - Number(!b.disponible) || cercania(a) - cercania(b) ||
      (a.precioUnidad?.unidad ?? "~").localeCompare(b.precioUnidad?.unidad ?? "~") ||
      (a.precioUnidad?.valor ?? a.precio) - (b.precioUnidad?.valor ?? b.precio))
    .slice(0, maximo);
}

const raices = (q: string) =>
  palabras(q).filter((p) => !VACIAS.has(p)).map((p) => (p.length > 3 ? p.replace(/(es|s)$/, "") : p));

const aciertos = (p: Producto, buscadas: string[]) => {
  const suyas = palabras(`${p.nombre} ${p.marca}`);
  return buscadas.filter((b) => suyas.some((s) => s.startsWith(b))).length;
};

/** Tiene todo lo buscado: sólo estos pueden llevarse el "más barato". */
export const calza = (p: Producto, q: string) => {
  const buscadas = raices(q);
  return aciertos(p, buscadas) === buscadas.length;
};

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

/**
 * Las dos únicas estrellas de una búsqueda: el envase que menos cuesta y el que sale más barato
 * por kilo, litro o unidad (en la medida más repetida, para no mezclar kilos con litros).
 */
export function destacados(productos: Producto[]) {
  const hay = productos.filter((p) => p.disponible);
  const [envase] = [...hay].sort((a, b) => a.precio - b.precio);
  const cuenta = new Map<string, number>();
  for (const p of hay) if (p.precioUnidad) cuenta.set(p.precioUnidad.unidad, (cuenta.get(p.precioUnidad.unidad) ?? 0) + 1);
  const [unidad] = [...cuenta].sort((a, b) => b[1] - a[1])[0] ?? [];
  const [medida] = hay
    .filter((p) => p.precioUnidad?.unidad === unidad)
    .sort((a, b) => a.precioUnidad!.valor - b.precioUnidad!.valor);
  return { envase, medida };
}
