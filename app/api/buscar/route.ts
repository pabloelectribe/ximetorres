import { busquedaGuardada, guardarBusqueda, reservarBusqueda } from "@/lib/almacen";
import { buscarJumbo } from "@/lib/jumbo";
import { consulta, ordenar } from "@/lib/ordenar";
import { buscarLider, cicloApify, TOPE_MENSUAL } from "@/lib/lider";

export const maxDuration = 200;

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  // En minúsculas para que "Leche" y "leche" compartan la misma respuesta guardada.
  const q = consulta((p.get("q") ?? "").trim().slice(0, 100));
  const tienda = p.get("super") ?? "jumbo";
  if (q.length < 2 || !["jumbo", "lider"].includes(tienda))
    return Response.json({ error: "Búsqueda inválida." }, { status: 400 });
  const token = process.env.APIFY_TOKEN;
  if (tienda === "lider" && !token) return Response.json({ error: "sin-configurar" }, { status: 503 });
  try {
    const guardada = tienda === "lider" ? await busquedaGuardada(q) : null;
    if (tienda === "lider" && !guardada) {
      const ciclo = await cicloApify(token!);
      if (!(await reservarBusqueda(TOPE_MENSUAL, ciclo.id)))
        return Response.json({ error: "tope-mensual", renueva: ciclo.renueva }, { status: 429 });
    }
    let todos = guardada;
    if (!todos && tienda === "lider") {
      const { productos, respondio } = await buscarLider(q, token!);
      // También si no quedó nada del súper: repetirla no debe pagarse de nuevo.
      if (respondio) await guardarBusqueda(q, productos);
      todos = productos;
    }
    todos ??= await buscarJumbo(q);
    const productos = ordenar(todos, q);
    // Cada búsqueda nueva en Lider cuesta dinero: la respuesta se reutiliza medio día.
    const segundos = tienda === "lider" ? 43_200 : 1800;
    return Response.json({ productos }, { headers: { "Cache-Control": `public, s-maxage=${segundos}` } });
  } catch (e) {
    console.error("buscar", tienda, q, e);
    return Response.json({ error: "El supermercado no respondió." }, { status: 502 });
  }
}
