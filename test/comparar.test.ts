import { test } from "node:test";
import assert from "node:assert/strict";
import { comparar, equivalente } from "../lib/comparar.ts";
import type { Item, SuperId } from "../lib/tipos.ts";

const item = (s: SuperId, nombre: string, precio: number, litros: number, mas: Partial<Item> = {}): Item => ({
  super: s, id: nombre, nombre, marca: "", imagen: null, url: "https://x.cl", precio, precioNormal: null,
  precioUnidad: { valor: precio / litros, unidad: "L" }, formato: null, ofertas: [], disponible: true,
  cantidad: 1, busqueda: "leche", ...mas,
});

test("elige el equivalente más parecido y, a igualdad, el más barato", () => {
  const mio = item("lider", "Leche entera Colun 1 L", 1000, 1);
  const otro = equivalente(mio, [
    item("jumbo", "Leche chocolate 1 L", 500, 1),
    item("jumbo", "Leche entera Colun 1 L", 1200, 1),
    item("jumbo", "Leche entera Soprole 1 L", 900, 1),
  ]);
  assert.equal(otro?.nombre, "Leche entera Colun 1 L");
});

test("compara a igual cantidad y deja fuera lo que no tiene equivalente", () => {
  const r = comparar([
    item("lider", "Leche entera 1 L", 1000, 1, { cantidad: 2, alternativa: { nombre: "Leche entera 2 L", precio: 2400, precioUnidad: { valor: 1200, unidad: "L" } } }),
    item("jumbo", "Leche descremada 1 L", 900, 1, { alternativa: { nombre: "Leche descremada 1 L", precio: 1100, precioUnidad: { valor: 1100, unidad: "L" } } }),
    item("jumbo", "Detergente", 5000, 1, { busqueda: "detergente" }),
  ]);
  assert.deepEqual(r.solo, { lider: 3100, jumbo: 3300 });
  assert.equal(r.separado, 2900);
  assert.equal(r.sinPar.length, 1);
});
