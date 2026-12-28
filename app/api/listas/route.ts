import { randomUUID } from "node:crypto";
import { borrar, guardar, ultimas } from "@/lib/almacen";
import type { Item, Lista } from "@/lib/tipos";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json({ listas: await ultimas() });
  } catch (e) {
    console.error("listas GET", e);
    return Response.json({ error: "No se pudieron leer las listas guardadas." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(id)) return Response.json({ error: "Lista inválida." }, { status: 400 });
  try {
    if (!(await borrar(id))) return Response.json({ error: "Esa lista ya no existe." }, { status: 404 });
    return Response.json({ borrada: id });
  } catch (e) {
    console.error("listas DELETE", e);
    return Response.json({ error: "No se pudo borrar la lista." }, { status: 500 });
  }
}

const urlSegura = (u: unknown) => typeof u === "string" && /^https:\/\//.test(u);
const esUnidad = (u: Item["precioUnidad"] | undefined) =>
  Number.isFinite(u?.valor) && u!.valor > 0 && ["kg", "L", "un"].includes(u!.unidad);
const esItem = (i: Item) =>
  i && (i.alternativa === undefined || (typeof i.alternativa?.nombre === "string" &&
    Number.isFinite(i.alternativa.precio) && esUnidad(i.alternativa.precioUnidad))) && ["lider", "jumbo"].includes(i.super) && typeof i.id === "string" && typeof i.nombre === "string" &&
  typeof i.busqueda === "string" && urlSegura(i.url) && (i.imagen === null || urlSegura(i.imagen)) &&
  Array.isArray(i.ofertas) && i.ofertas.every((o) => typeof o === "string") &&
  (i.precioUnidad === null || (Number.isFinite(i.precioUnidad?.valor) && ["kg", "L", "un"].includes(i.precioUnidad.unidad))) &&
  Number.isFinite(i.precio) && Number.isInteger(i.cantidad) && i.cantidad > 0;

export async function POST(req: Request) {
  const texto = await req.text();
  if (texto.length > 500_000) return Response.json({ error: "La lista es demasiado grande." }, { status: 413 });
  let datos: { nombre?: unknown; items?: unknown };
  try {
    datos = JSON.parse(texto);
  } catch {
    return Response.json({ error: "Datos inválidos." }, { status: 400 });
  }
  if (!Array.isArray(datos?.items) || !datos.items.length || !datos.items.every(esItem))
    return Response.json({ error: "La lista está vacía o tiene productos inválidos." }, { status: 400 });

  const creada = new Date().toISOString();
  const nombre = String(datos.nombre ?? "").trim().slice(0, 80) || "Lista del súper";
  const lista: Lista = { id: randomUUID(), nombre, creada, items: datos.items };
  try {
    await guardar(lista);
    return Response.json({ lista }, { status: 201 });
  } catch (e) {
    console.error("listas POST", e);
    return Response.json({ error: "No se pudo guardar la lista." }, { status: 500 });
  }
}
