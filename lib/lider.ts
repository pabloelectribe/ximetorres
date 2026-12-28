import { precioPorUnidad } from "./formato.ts";
import { urlLider, type Producto } from "./tipos.ts";

// Lider bloquea las consultas automáticas, así que los datos vienen de un servicio de terceros
// (actor scraperschile/lider-cl en Apify). Se paga por producto: por eso se piden pocos.
export const POR_BUSQUEDA = 20;
/** 80 búsquedas × ~US$0,06 ≈ el crédito mensual gratuito de Apify (US$5). */
export const TOPE_MENSUAL = 80;
const ACTOR = "https://api.apify.com/v2/acts/scraperschile~lider-cl/run-sync-get-dataset-items";

type Crudo = {
  id?: string; us_item_id?: string; name?: string; brand?: string; url?: string; thumbnail?: string;
  price?: number | string; was_price?: number | string; list_price?: number | string; availability_value?: string; availability?: string;
};

// Los precios son pesos sin decimales; si llegan como texto, "$1.290" es 1290.
const pesos = (v: unknown) => (typeof v === "number" ? Math.round(v) : Number(String(v ?? "").replace(/\D/g, "")));
const https = (u?: string) => (u?.startsWith("https://") ? u : null);

export function leerLider(crudos: Crudo[]): Producto[] {
  const vistos = new Map<string, Producto>();
  for (const c of crudos) {
    const precio = pesos(c.price);
    const id = c.us_item_id || c.id || c.url;
    if (!id || !c.name || !(precio > 0)) continue;
    const normal = Math.max(pesos(c.was_price), pesos(c.list_price));
    vistos.set(id, {
      super: "lider",
      id,
      nombre: c.name,
      marca: c.brand ?? "",
      imagen: https(c.thumbnail),
      url: https(c.url) ?? urlLider(c.name),
      precio,
      precioNormal: normal > precio ? normal : null,
      ...precioPorUnidad(c.name, precio),
      ofertas: [],
      disponible: !/out.?of.?stock|agotado|sin stock/i.test(`${c.availability_value} ${c.availability}`),
    });
  }
  return [...vistos.values()];
}

export async function buscarLider(q: string, token: string): Promise<Producto[]> {
  const r = await fetch(`${ACTOR}?timeout=60&maxTotalChargeUsd=0.1`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ term: q, maxPages: 1, pageSize: POR_BUSQUEDA }),
    signal: AbortSignal.timeout(75_000),
  });
  if (!r.ok) throw new Error(`Apify respondió ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const crudos = (await r.json()) as Crudo[];
  const productos = leerLider(crudos);
  if (crudos.length && !productos.length) throw new Error(`Formato inesperado de Apify: ${Object.keys(crudos[0]).join(",")}`);
  return productos;
}
