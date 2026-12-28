import { buscarJumbo } from "@/lib/jumbo";

export const maxDuration = 30;

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const q = (p.get("q") ?? "").trim().slice(0, 100);
  if (q.length < 2)
    return Response.json({ error: "Búsqueda inválida." }, { status: 400 });
  try {
    const productos = await buscarJumbo(q);
    return Response.json({ productos }, { headers: { "Cache-Control": "public, s-maxage=1800" } });
  } catch (e) {
    console.error("buscar", q, e);
    return Response.json({ error: "Jumbo no respondió." }, { status: 502 });
  }
}
