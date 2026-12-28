import { test } from "node:test";
import assert from "node:assert/strict";
import { contenido } from "../lib/formato.ts";
import { consulta, destacados, emparejar, ordenar } from "../lib/ordenar.ts";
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
  assert.deepEqual(r.map((x) => x.precio), [4800, 16750, 15000]);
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

test("entiende cómo se dice en la casa", () => {
  assert.equal(consulta("Confort"), "papel higienico");
  assert.equal(consulta("coca zero"), "coca cola zero");
  assert.equal(ordenar([p("jumbo", "Bebida Coca-Cola Sin Azúcar 1.5 L", "Coca-Cola", 1700, 1.5)], "coca zero").length, 1);
  const r = ordenar([
    p("jumbo", "Leche Sabor Chocolate 1 L", "Colun", 900, 1),
    p("jumbo", "Chocolate Trencito 150 g", "Nestlé", 2000, 0.15, "kg"),
    p("jumbo", "Barra de Chocolate Sahne-Nuss 250 g", "Nestlé", 4000, 0.25, "kg"),
    p("jumbo", "Chocolate Ambrosoli 100 g", "Ambrosoli", 1800, 0.1, "kg"),
  ], "chocolate");
  assert.equal(r.length, 3);
});

test("sólo dos estrellas: envase más barato y mejor precio por kilo", () => {
  const chico = p("lider", "Yogur 110 g", "", 390, 0.11, "kg");
  const grande = p("jumbo", "Yogur 1 kg", "", 3000, 1, "kg");
  const r = destacados([p("jumbo", "Yogur 150 g", "", 800, 0.15, "kg"), grande, chico]);
  assert.equal(r.envase, chico);
  assert.equal(r.medida, grande);
});
