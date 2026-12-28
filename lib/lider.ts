import { precioPorUnidad } from "./formato.ts";
import { clp, urlLider, type Producto, type Unidad } from "./tipos.ts";

// Lider bloquea las consultas automáticas, así que los datos vienen de un servicio de terceros
// (actor moggedhq/lider-chile-scraper en Apify). Se paga por producto: por eso se piden pocos.
export const POR_BUSQUEDA = 20;
/** 80 búsquedas × ~US$0,06 ≈ el crédito mensual gratuito de Apify (US$5). */
export const TOPE_MENSUAL = 80;
const ACTOR = "https://api.apify.com/v2/acts/moggedhq~lider-chile-scraper/run-sync-get-dataset-items";

type Crudo = {
  recordType?: string; productId?: string; title?: string; brand?: string; url?: string; imageUrl?: string;
  price?: number | null; regularPrice?: number | null; unitPrice?: number | null; unitOfMeasure?: string | null;
  inStock?: boolean | null; sellerType?: string | null; multiBuyQuantity?: number | null; multiBuyPrice?: number | null;
  categoryPath?: string[] | null;
};

const UNIDADES: Record<string, Unidad> = { kg: "kg", l: "L", lt: "L", unit: "un", un: "un" };
/** La búsqueda recorre todo lider.cl: estas secciones no son del supermercado. */
const NO_ES_SUPER = /tecnolog|electro|juguet|deporte|mueble|vestuario|calzado|automotriz|ferreter|dormitorio|libros|decoraci|jard[ií]n|perfume/i;
const https = (u?: string) => (u?.startsWith("https://") ? u : null);

/** El servidor de fotos de Lider entrega 2.000 px por defecto; se piden chicas para que carguen rápido. */
const miniatura = (u: string | null) =>
  u?.startsWith("https://i5.walmartimages.cl/") ? `${u.split("?")[0]}?odnHeight=240&odnWidth=240&odnBg=FFFFFF` : u;

export function leerLider(crudos: Crudo[]): Producto[] {
  const vistos = new Map<string, Producto>();
  for (const c of crudos) {
    const precio = Math.round(c.price ?? 0);
    // Sólo lo que vende Lider: el "marketplace" son terceros y no sale en la compra del súper.
    if (!c.productId || !c.title || !(precio > 0) || c.sellerType === "EXTERNAL") continue;
    if (NO_ES_SUPER.test(c.categoryPath?.join(" ") ?? "")) continue;
    const deducido = precioPorUnidad(c.title, precio);
    const unidad = UNIDADES[c.unitOfMeasure?.toLowerCase() ?? ""];
    const { multiBuyQuantity: n, multiBuyPrice: total } = c;
    vistos.set(c.productId, {
      super: "lider",
      id: c.productId,
      nombre: c.title,
      marca: c.brand ?? "",
      imagen: miniatura(https(c.imageUrl)),
      url: https(c.url) ?? urlLider(c.title),
      precio,
      precioNormal: (c.regularPrice ?? 0) > precio ? Math.round(c.regularPrice!) : null,
      // "1 un" en un pack de 2,7 kg no sirve para comparar: manda el peso o volumen del nombre.
      precioUnidad: unidad && c.unitPrice && !(unidad === "un" && deducido.precioUnidad && deducido.precioUnidad.unidad !== "un") ? { valor: c.unitPrice, unidad } : deducido.precioUnidad,
      formato: deducido.formato,
      ofertas: n && n > 1 && total ? [`Lleva ${n}: ${clp(total / n)} c/u`] : [],
      disponible: c.inStock !== false,
    });
  }
  return [...vistos.values()];
}

/** `respondio` distingue "no hay nada del súper" (se guarda) de una respuesta vacía del servicio. */
export async function buscarLider(q: string, token: string): Promise<{ productos: Producto[]; respondio: boolean }> {
  const r = await fetch(`${ACTOR}?timeout=150&maxTotalChargeUsd=0.1`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ searchTerms: [q], maxItems: POR_BUSQUEDA, maxItemsPerSearch: POR_BUSQUEDA }),
    signal: AbortSignal.timeout(160_000),
  });
  if (!r.ok) throw new Error(`Apify respondió ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const filas = ((await r.json()) as Crudo[]).filter((c) => c.recordType !== "NOTE");
  if (filas.length && !filas.some((c) => c.title)) throw new Error(`Formato inesperado de Apify: ${Object.keys(filas[0]).join(",")}`);
  return { productos: leerLider(filas), respondio: filas.length > 0 };
}

export type Ciclo = { id: string; renueva: string | null };

/** Ciclo de cobro de la cuenta de Apify, para que el tope se reinicie junto con el crédito. */
export async function cicloApify(token: string, ahora = new Date()): Promise<Ciclo> {
  try {
    const r = await fetch("https://api.apify.com/v2/users/me/limits", {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) throw new Error(`Apify respondió ${r.status}`);
    const { startAt, endAt } = (await r.json()).data.monthlyUsageCycle;
    // El ciclo termina al final de endAt: el crédito vuelve el instante siguiente.
    return { id: startAt.slice(0, 10), renueva: new Date(Date.parse(endAt) + 1).toISOString() };
  } catch (e) {
    // Sin ese dato se cuenta por mes calendario, para no quedarse sin tope.
    console.error("ciclo de Apify", e);
    return { id: ahora.toISOString().slice(0, 7), renueva: null };
  }
}
