import test from "node:test";
import assert from "node:assert/strict";
import { leerJumbo } from "../lib/jumbo.ts";

const promo = { mQuantity: 1, paymentMethods: "ALL", userProperties: "ALL" };
const pagina = (items: object[]) => {
  const flujo = items.map((i, n) => `x${JSON.stringify({ product: { productId: `${n}`, slug: `p-${n}`, brand: "M", items: [i] } })}`).join("\n");
  return `<script>self.__next_f.push(${JSON.stringify([1, flujo])})</script>`;
};
const base = { skuId: "1", name: 'Arroz {"raro"} 1 kg', price: 1550, listPrice: 1890, stock: true, images: [], ppumPrice: 1550, ppumMeasurementUnit: "kg" };

test("lee precio, oferta condicionada y url", () => {
  const [p] = leerJumbo(pagina([{ ...base, promotions: [
    { ...promo, unitPrice: 1550 },
    { ...promo, unitPrice: 1390, paymentMethods: "CENCOSUD_CARD" },
    { ...promo, unitPrice: 825, mQuantity: 4, userProperties: "PRIME_USER" },
  ] }]));
  assert.equal(p.precio, 1550);
  assert.equal(p.precioNormal, 1890);
  assert.equal(p.url, "https://www.jumbo.cl/p-0/p");
  assert.deepEqual(p.ofertas, ["$1.390, con Tarjeta Cencosud", "Lleva 4: $825 c/u, sólo Jumbo Prime"]);
});

test("corrige el precio por litro cuando Jumbo repite el total", () => {
  const [p] = leerJumbo(pagina([{ ...base, name: "Detergente 3 L", price: 9900, ppumPrice: 9900, ppumMeasurementUnit: "lt" }]));
  assert.deepEqual(p.precioUnidad, { valor: 3300, unidad: "L" });
});

test("falla si la página cambió", () => assert.throws(() => leerJumbo("<html></html>")));
