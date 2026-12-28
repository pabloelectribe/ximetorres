import type { Producto, Unidad } from "./tipos.ts";

const FACTORES: Record<string, [Unidad, number]> = {
  kg: ["kg", 1], kilo: ["kg", 1], kilos: ["kg", 1],
  g: ["kg", 1e-3], gr: ["kg", 1e-3], grs: ["kg", 1e-3], gramos: ["kg", 1e-3],
  l: ["L", 1], lt: ["L", 1], lts: ["L", 1], litro: ["L", 1], litros: ["L", 1],
  ml: ["L", 1e-3], cc: ["L", 1e-3],
  un: ["un", 1], und: ["un", 1], uds: ["un", 1], unid: ["un", 1], unidad: ["un", 1], unidades: ["un", 1],
  rollos: ["un", 1], huevos: ["un", 1],
};
const NUM = String.raw`(\d+(?:[.,]\d+)?)`;
const UNI = Object.keys(FACTORES).sort((a, b) => b.length - a.length).join("|");
const numero = (s: string) => Number(s.replace(",", "."));

/** Deduce el contenido total desde el nombre: "Leche 6 un x 200 ml" → 1.2 L. */
export function contenido(nombre: string): { cantidad: number; unidad: Unidad; texto: string } | null {
  const t = nombre.toLowerCase();
  const medida = [...t.matchAll(new RegExp(`${NUM}\\s*(${UNI})(?![a-záéíóúñ])`, "g"))].map((m) => {
    const [unidad, factor] = FACTORES[m[2]];
    return { cantidad: numero(m[1]) * factor, unidad, texto: m[0] };
  });
  const peso = medida.find((m) => m.unidad !== "un");
  const unidades = medida.find((m) => m.unidad === "un");
  const pack = t.match(/(?:pack(?: de)?|x)\s*(\d+)(?![\d.,]*\s*(?:kg|g|gr|grs|l|lt|ml|cc)\b)/);
  const n = unidades?.cantidad ?? (pack ? Number(pack[1]) : 1);
  if (peso && peso.cantidad > 0) {
    // "200 g c/u" o "6 un x 200 ml" multiplica; "10 un 500 g" suele ser el peso total.
    const multiplica = n > 1 && (/c\/u|cada un|pack(?: de)? \d+ ?un|x\s*\d+\s*un/.test(t) || /\d\s*(?:un|und|unid|unidades)?\s*x\s*\d/.test(t) || (!unidades && !!pack));
    // "Pack 6 Caja 690 g" es el peso del pack completo, no de cada caja.
    const esTotal = peso.unidad === "kg" && peso.cantidad > 0.5 && !unidades && !/c\/u|cada un|\d\s*x\s*\d/.test(t);
    return multiplica && !esTotal
      ? { cantidad: peso.cantidad * n, unidad: peso.unidad, texto: `${n} × ${peso.texto}` }
      : peso;
  }
  return unidades && unidades.cantidad > 0 ? unidades : null;
}

export function precioPorUnidad(nombre: string, precio: number): Pick<Producto, "formato" | "precioUnidad"> {
  const c = contenido(nombre);
  return c
    ? { formato: c.texto, precioUnidad: { valor: precio / c.cantidad, unidad: c.unidad } }
    : { formato: null, precioUnidad: null };
}
