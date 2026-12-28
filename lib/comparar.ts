import { total, type Alternativa, type Item, type Producto, type SuperId } from "./tipos.ts";

const palabras = (s: string) =>
  new Set(s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z]{3,}/g) ?? []);

/** El producto del otro súper más parecido: misma unidad, más palabras en común y, a igualdad, el más barato. */
export function equivalente(item: Item, candidatos: Producto[]): Alternativa | undefined {
  const unidad = item.precioUnidad?.unidad;
  if (!unidad) return undefined;
  const nombre = palabras(item.nombre);
  const parecido = (p: Producto) => [...palabras(p.nombre)].filter((x) => nombre.has(x)).length;
  const [mejor] = candidatos
    .filter((p) => p.super !== item.super && p.disponible && p.precioUnidad?.unidad === unidad)
    .map((p) => ({ p, n: parecido(p) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || a.p.precioUnidad!.valor - b.p.precioUnidad!.valor);
  return mejor && { nombre: mejor.p.nombre, precio: mejor.p.precio, precioUnidad: mejor.p.precioUnidad! };
}

/**
 * Cuánto habría costado la lista entera en cada súper, a igual cantidad de producto.
 * Sólo entran a los totales los productos con equivalente; el resto se informa aparte.
 */
export function comparar(items: Item[]) {
  const solo: Record<SuperId, number> = { lider: 0, jumbo: 0 };
  const pares: { item: Item; otro: Alternativa; costo: number }[] = [];
  const sinPar: Item[] = [];
  for (const item of items) {
    const otroSuper: SuperId = item.super === "lider" ? "jumbo" : "lider";
    const otro = item.alternativa ??
      equivalente(item, items.filter((i) => i.super === otroSuper && i.busqueda === item.busqueda));
    if (!otro || !item.precioUnidad || otro.precioUnidad.unidad !== item.precioUnidad.unidad) {
      sinPar.push(item);
      continue;
    }
    const costo = Math.round((otro.precioUnidad.valor * item.precio * item.cantidad) / item.precioUnidad.valor);
    solo[item.super] += item.precio * item.cantidad;
    solo[otroSuper] += costo;
    pares.push({ item, otro, costo });
  }
  return { solo, separado: total(pares.map((p) => p.item)), pares, sinPar };
}
