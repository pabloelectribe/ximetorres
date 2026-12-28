import test from "node:test";
import assert from "node:assert/strict";
import { leerLider } from "../lib/lider.ts";

test("normaliza precios, oferta, unidad y stock", () => {
  const [a, b] = leerLider([
    { us_item_id: "1", name: "Leche Colun 1 L", price: "$1.050", was_price: 1290, url: "https://www.lider.cl/ip/1" },
    { id: "2", name: "Arroz 1 kg", price: 1500, availability_value: "OUT_OF_STOCK" },
    { id: "3", name: "Sin precio" },
  ]);
  assert.equal(a.precio, 1050);
  assert.equal(a.precioNormal, 1290);
  assert.deepEqual(a.precioUnidad, { valor: 1050, unidad: "L" });
  assert.equal(a.disponible, true);
  assert.equal(b.disponible, false);
  assert.ok(b.url.startsWith("https://"));
});
