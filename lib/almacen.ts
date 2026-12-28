import { get, list, put } from "@vercel/blob";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import type { Lista } from "./tipos.ts";

// Cada versión es un JSON inmutable en Vercel Blob (almacén privado).
// En desarrollo, sin Blob configurado, se guarda en ./.datos
const PREFIJO = "listas/";
const LOCAL = ".datos";
const enVercel = !!process.env.VERCEL || !!process.env.BLOB_READ_WRITE_TOKEN;

export async function guardar(lista: Lista) {
  const nombre = `${lista.creada.replace(/[:.]/g, "-")}_${lista.id}.json`;
  const cuerpo = JSON.stringify(lista);
  if (enVercel) {
    await put(PREFIJO + nombre, cuerpo, { access: "private", contentType: "application/json" });
  } else {
    await mkdir(LOCAL, { recursive: true });
    await writeFile(`${LOCAL}/${nombre}`, cuerpo);
  }
}

export async function ultimas(max = 30): Promise<Lista[]> {
  if (!enVercel) {
    const archivos = (await readdir(LOCAL).catch(() => [])).sort().reverse().slice(0, max);
    return Promise.all(archivos.map(async (a) => JSON.parse(await readFile(`${LOCAL}/${a}`, "utf8"))));
  }
  const rutas: string[] = [];
  let cursor: string | undefined;
  do {
    const r = await list({ prefix: PREFIJO, cursor });
    rutas.push(...r.blobs.map((b) => b.pathname));
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  const recientes = rutas.sort().reverse().slice(0, max);
  const listas = await Promise.all(
    recientes.map(async (ruta) => {
      const r = await get(ruta, { access: "private" });
      return r?.statusCode === 200 ? ((await new Response(r.stream).json()) as Lista) : null;
    }),
  );
  return listas.filter((l) => l !== null);
}
