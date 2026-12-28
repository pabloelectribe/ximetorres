import { busquedasUsadas } from "@/lib/almacen";
import { cicloApify, TOPE_MENSUAL } from "@/lib/lider";

export const dynamic = "force-dynamic";

export async function GET() {
  const token = process.env.APIFY_TOKEN;
  if (!token) return Response.json({ error: "sin-configurar" }, { status: 503 });
  try {
    const ciclo = await cicloApify(token);
    const quedan = Math.max(0, TOPE_MENSUAL - (await busquedasUsadas(ciclo.id)));
    return Response.json({ quedan, tope: TOPE_MENSUAL, renueva: ciclo.renueva });
  } catch (e) {
    console.error("cupo", e);
    return Response.json({ error: "No se pudo consultar el cupo." }, { status: 500 });
  }
}
