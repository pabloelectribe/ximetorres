import { agregarPalabra, palabrasGuardadas, quitarPalabra } from "@/lib/almacen";
import { normal } from "@/lib/diccionario";

export const dynamic = "force-dynamic";

const limpia = (x: unknown) => String(x ?? "").trim().replace(/\s+/g, " ").toLowerCase().slice(0, 40);
const falla = (e: unknown) => {
  console.error("diccionario", e);
  return Response.json({ error: "No se pudo usar el diccionario." }, { status: 500 });
};

export async function GET() {
  try {
    return Response.json({ palabras: await palabrasGuardadas() });
  } catch (e) {
    return falla(e);
  }
}

export async function POST(req: Request) {
  const datos = await req.json().catch(() => null);
  const de = normal(limpia(datos?.de));
  const a = limpia(datos?.a);
  if (de.length < 2 || a.length < 2) return Response.json({ error: "Completa las dos palabras." }, { status: 400 });
  try {
    if ((await palabrasGuardadas()).length >= 100) return Response.json({ error: "El diccionario está lleno." }, { status: 409 });
    await agregarPalabra({ de, a });
    return Response.json({ palabra: { de, a } }, { status: 201 });
  } catch (e) {
    return falla(e);
  }
}

export async function DELETE(req: Request) {
  try {
    await quitarPalabra(normal(limpia(new URL(req.url).searchParams.get("de"))));
    return Response.json({ ok: true });
  } catch (e) {
    return falla(e);
  }
}
