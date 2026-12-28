import test from "node:test";
import assert from "node:assert/strict";
import { contenido } from "../lib/formato.ts";

const casos: [string, number | null, string?][] = [
  ["Leche entera Colun 1 L", 1, "L"],
  ["Leche 6 un x 200 ml", 1.2, "L"],
  ["Pack 12 Cerveza lata 350 cc", 4.2, "L"],
  ["Arroz grado 1 Tucapel 1 kg", 1, "kg"],
  ["Yoghurt batido 125 g", 0.125, "kg"],
  ["Aceite 1,5 L", 1.5, "L"],
  ["Hamburguesa 10 un 500 g", 0.5, "kg"],
  ["Papel higiénico 12 rollos", 12, "un"],
  ["Huevos 30 un.", 30, "un"],
  ["Pack 6 un. Leche Colun Entera 200 ml", 1.2, "L"],
  ["Leche Colun 1 L x 12 un.", 12, "L"],
  ["Palta hass", null],
];
for (const [n, cantidad, unidad] of casos)
  test(n, () => {
    const c = contenido(n);
    if (cantidad === null) return assert.equal(c, null);
    assert.ok(c && Math.abs(c.cantidad - cantidad) < 1e-9, JSON.stringify(c));
    assert.equal(c.unidad, unidad);
  });
