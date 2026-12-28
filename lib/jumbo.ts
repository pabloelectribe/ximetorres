import { precioPorUnidad } from "./formato.ts";
import { clp, type Producto, type Unidad } from "./tipos.ts";

// jumbo.cl no tiene API pública documentada: leemos la página pública de búsqueda
// (la ruta que indica su llms.txt), que trae los productos como JSON embebido.
type Promo = { unitPrice: number; mQuantity: number; paymentMethods: string; userProperties: string };
type Crudo = {
  slug: string;
  brand?: string;
  items: {
    skuId: string; name: string; price: number; listPrice: number; stock: boolean; images?: string[];
    ppumPrice?: number; ppumMeasurementUnit?: string; promotions?: Promo[];
  }[];
};

const UNIDADES: Record<string, [Unidad, number]> = {
  kg: ["kg", 1], g: ["kg", 1000], gr: ["kg", 1000],
  l: ["L", 1], lt: ["L", 1], ml: ["L", 1000], cc: ["L", 1000], un: ["un", 1],
};

/** Sólo promociones con condición: las que valen para todos ya vienen en el precio. */
function ofertas(promos: Promo[] = []): string[] {
  return promos
    .filter((p) => p.unitPrice > 0 && (p.mQuantity > 1 || p.paymentMethods !== "ALL" || p.userProperties !== "ALL"))
    .map((p) => {
      const precio = p.mQuantity > 1 ? `Lleva ${p.mQuantity}: ${clp(p.unitPrice)} c/u` : clp(p.unitPrice);
      const con = [
        p.paymentMethods === "CENCOSUD_CARD" ? "con Tarjeta Cencosud" : p.paymentMethods !== "ALL" && "con medio de pago especial",
        p.userProperties === "PRIME_USER" ? "sólo Jumbo Prime" : p.userProperties !== "ALL" && "sólo algunos clientes",
      ].filter(Boolean);
      return [precio, ...con].join(", ");
    });
}

/** Texto del objeto JSON que empieza en `desde`, respetando strings y llaves anidadas. */
function objeto(s: string, desde: number): string | null {
  let nivel = 0, enTexto = false;
  for (let i = desde; i < s.length; i++) {
    const c = s[i];
    if (enTexto) {
      if (c === "\\") i++;
      else if (c === '"') enTexto = false;
    } else if (c === '"') enTexto = true;
    else if (c === "{") nivel++;
    else if (c === "}" && --nivel === 0) return s.slice(desde, i + 1);
  }
  return null;
}

export function leerJumbo(html: string): Producto[] {
  const flujo = [...html.matchAll(/self\.__next_f\.push\((\[.*?\])\)<\/script>/gs)]
    .map((m) => { try { return JSON.parse(m[1])[1] ?? ""; } catch { return ""; } })
    .join("");
  if (!flujo) throw new Error("Jumbo cambió el formato de su página");
  const vistos = new Map<string, Producto>();
  for (const m of flujo.matchAll(/"product":(?=\{"productId")/g)) {
    const texto = objeto(flujo, m.index + m[0].length);
    if (!texto) continue;
    const p = JSON.parse(texto) as Crudo;
    const i = p.items?.[0];
    if (!i || !(i.price > 0) || vistos.has(i.skuId)) continue;
    const deducido = precioPorUnidad(i.name, i.price);
    // A veces Jumbo repite el precio total como precio por unidad (un bidón de 3 L a "$9.900 por L"):
    // en ese caso vale más lo que dice el nombre.
    const u = i.ppumPrice === i.price && deducido.precioUnidad ? undefined : UNIDADES[i.ppumMeasurementUnit?.toLowerCase() ?? ""];
    vistos.set(i.skuId, {
      super: "jumbo",
      id: i.skuId,
      nombre: i.name,
      marca: p.brand ?? "",
      imagen: i.images?.[0] ?? null,
      url: `https://www.jumbo.cl/${p.slug}/p`,
      precio: i.price,
      precioNormal: i.listPrice > i.price ? i.listPrice : null,
      precioUnidad: u && i.ppumPrice ? { valor: i.ppumPrice * u[1], unidad: u[0] } : deducido.precioUnidad,
      formato: deducido.formato,
      ofertas: ofertas(i.promotions),
      disponible: i.stock,
    });
  }
  return [...vistos.values()];
}

export async function buscarJumbo(q: string): Promise<Producto[]> {
  const r = await fetch(`https://www.jumbo.cl/busqueda?ft=${encodeURIComponent(q)}`, {
    headers: { "User-Agent": "superxime/1.0", "Accept-Language": "es-CL" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!r.ok) throw new Error(`Jumbo respondió ${r.status}`);
  return leerJumbo(await r.text());
}
