import { test } from "node:test";
import assert from "node:assert/strict";
import { contenido } from "../lib/formato.ts";
import { emparejar, ordenar } from "../lib/ordenar.ts";
import type { Producto, SuperId, Unidad } from "../lib/tipos.ts";

const p = (s: SuperId, nombre: string, marca: string, precio: number, cantidad: number, unidad: Unidad = "L"): Producto => ({
  super: s, id: nombre, nombre, marca, imagen: null, url: "https://x.cl", precio, precioNormal: null,
  precioUnidad: { valor: precio / cantidad, unidad }, formato: null, ofertas: [], disponible: true,
});

test("saca la publicidad que no calza, ordena y limita", () => {
  const r = ordenar([
    p("jumbo", "Insecticida Raid Doble Acción", "Raid", 7590, 0.5),
    p("jumbo", "Pack Detergente Ariel 3.6 L", "Ariel", 16750, 3.6),
    p("jumbo", "Detergente Líquido Ariel 3 L", "Ariel", 15000, 3),
    p("jumbo", "Detergente Ariel 1.2 L", "Ariel", 4800, 1.2),
  ], "detergentes ariel");
  assert.deepEqual(r.map((x) => x.precio), [4800, 15000, 16750]);
  assert.equal(ordenar(Array.from({ length: 15 }, (_, i) => p("jumbo", `Leche ${i}`, "", 1000 + i, 1)), "leche").length, 10);
});

test("empareja sólo el mismo producto", () => {
  const r = emparejar(
    [p("lider", "Leche Entera Natural 1 L", "Colun", 1090, 1), p("lider", "Detergente Líquido Ariel Toque de Downy 1.2L", "Ariel", 6790, 1.2)],
    [p("jumbo", "Leche Descremada Natural 1 L", "Colun", 990, 1), p("jumbo", "Leche Colun Entera Natural 1 L", "Colun", 1190, 1),
      p("jumbo", "Detergente Líquido Ariel Toque de Downy 3 L", "Ariel", 15000, 3)],
  );
  assert.deepEqual(r.map((x) => [x.lider.precio, x.jumbo.precio]), [[1090, 1190]]);
});

test("reconoce yoghurt como yogur, exige la marca y no multiplica el peso del pack", () => {
  const r = ordenar([
    p("lider", "Yoghurt Batido Yoghito Pack 6 Caja 690 gr", "Soprole", 2090, 0.69, "kg"),
    p("lider", "Yoghurt Oikos Batido Miel 142 g", "Danone", 1190, 0.142, "kg"),
    p("lider", "Yoghurt Protein Frutilla 155 g", "Soprole", 840, 0.155, "kg"),
  ], "yogur oikos");
  assert.deepEqual(r.map((x) => x.precio), [1190]);
  assert.equal(contenido("Yoghurt Batido Yoghito Pack 6 Caja 690 gr")?.texto, "690 gr");
});
