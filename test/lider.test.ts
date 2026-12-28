import test from "node:test";
import assert from "node:assert/strict";
import { leerLider } from "../lib/lider.ts";

test("normaliza precios, ofertas, unidad y stock; omite marketplace", () => {
  const r = leerLider([
    { productId: "1", title: "Leche Colun 1 L", price: 1050, regularPrice: 1290, unitPrice: 1050, unitOfMeasure: "l", inStock: true, sellerType: "INTERNAL" },
    { productId: "2", title: "Arroz 1 kg", price: 1500, inStock: false, fulfillment: [{ method: "PICKUP" }], multiBuyQuantity: 2, multiBuyPrice: 2500 },
    { productId: "3", title: "De un tercero", price: 900, sellerType: "EXTERNAL" },
    { recordType: "NOTE" },
  ]);
  assert.equal(r.length, 2);
  const [a, b] = r;
  assert.equal(a.precioNormal, 1290);
  assert.deepEqual(a.precioUnidad, { valor: 1050, unidad: "L" });
  assert.equal(a.disponible, true);
  assert.equal(b.disponible, false);
  assert.equal(b.soloRetiro, true);
  assert.equal(a.soloRetiro, false);
  assert.deepEqual(b.ofertas, ["Lleva 2: $1.250 c/u"]);
  assert.ok(b.url.startsWith("https://"));
});
