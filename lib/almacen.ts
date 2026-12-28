import { copy, del, get, list, put } from "@vercel/blob";
import { createHash, randomUUID } from "node:crypto";
import type { Palabra } from "./diccionario.ts";
import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import type { Lista, Producto } from "./tipos.ts";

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
    const archivos = (await readdir(LOCAL).catch(() => [] as string[])).filter((a) => a.endsWith(".json")).sort().reverse().slice(0, max);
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

/** Saca la lista del historial. Queda apartada en borradas/, por si hay que recuperarla. */
export async function borrar(id: string): Promise<boolean> {
  const sufijo = `_${id}.json`;
  if (!enVercel) {
    const archivo = (await readdir(LOCAL).catch(() => [] as string[])).find((a) => a.endsWith(sufijo));
    if (!archivo) return false;
    await mkdir(`${LOCAL}/borradas`, { recursive: true });
    await rename(`${LOCAL}/${archivo}`, `${LOCAL}/borradas/${archivo}`);
    return true;
  }
  let cursor: string | undefined;
  do {
    const r = await list({ prefix: PREFIJO, cursor });
    const blob = r.blobs.find((b) => b.pathname.endsWith(sufijo));
    if (blob) {
      await copy(blob.pathname, `borradas/${blob.pathname.slice(PREFIJO.length)}`, { access: "private" });
      await del(blob.pathname);
      return true;
    }
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return false;
}

const rutaBusqueda = (q: string) => `busquedas-lider/${createHash("sha1").update(q).digest("hex")}.json`;

/** Respuesta de Lider ya pagada y con menos de un día: sale al tiro y no gasta otra búsqueda. */
export async function busquedaGuardada(q: string): Promise<Producto[] | null> {
  try {
    let texto: string;
    if (enVercel) {
      const r = await get(rutaBusqueda(q), { access: "private" });
      if (r?.statusCode !== 200) return null;
      texto = await new Response(r.stream).text();
    } else texto = await readFile(`${LOCAL}/${rutaBusqueda(q)}`, "utf8");
    const { fecha, productos } = JSON.parse(texto);
    return Date.now() - fecha < 86_400_000 ? productos : null;
  } catch {
    return null;
  }
}

export async function guardarBusqueda(q: string, productos: Producto[]) {
  const cuerpo = JSON.stringify({ fecha: Date.now(), productos });
  try {
    if (enVercel)
      await put(rutaBusqueda(q), cuerpo, { access: "private", contentType: "application/json", allowOverwrite: true });
    else {
      await mkdir(`${LOCAL}/busquedas-lider`, { recursive: true });
      await writeFile(`${LOCAL}/${rutaBusqueda(q)}`, cuerpo);
    }
  } catch (e) {
    console.error("guardar búsqueda", e);
  }
}

export async function busquedasUsadas(ciclo: string): Promise<number> {
  if (enVercel) return (await list({ prefix: `usos-lider/${ciclo}/` })).blobs.length;
  return (await readdir(`${LOCAL}/usos-lider/${ciclo}`).catch(() => [])).length;
}

// Un archivo por palabra: así dos personas pueden agregar a la vez sin pisarse.
const rutaPalabra = (de: string) => `diccionario/${createHash("sha1").update(de).digest("hex")}.json`;

export async function palabrasGuardadas(): Promise<Palabra[]> {
  let todas: (Palabra | null)[];
  if (enVercel) {
    const { blobs } = await list({ prefix: "diccionario/" });
    todas = await Promise.all(blobs.map(async (b) => {
      const r = await get(b.pathname, { access: "private" });
      return r?.statusCode === 200 ? ((await new Response(r.stream).json()) as Palabra) : null;
    }));
  } else {
    const archivos = await readdir(`${LOCAL}/diccionario`).catch(() => [] as string[]);
    todas = await Promise.all(archivos.map(async (a) => JSON.parse(await readFile(`${LOCAL}/diccionario/${a}`, "utf8"))));
  }
  return todas.filter((p) => p !== null).sort((a, b) => a.de.localeCompare(b.de));
}

export async function agregarPalabra(p: Palabra) {
  const cuerpo = JSON.stringify(p);
  if (enVercel) await put(rutaPalabra(p.de), cuerpo, { access: "private", contentType: "application/json", allowOverwrite: true });
  else {
    await mkdir(`${LOCAL}/diccionario`, { recursive: true });
    await writeFile(`${LOCAL}/${rutaPalabra(p.de)}`, cuerpo);
  }
}

export async function quitarPalabra(de: string) {
  if (enVercel) await del(rutaPalabra(de));
  else await rm(`${LOCAL}/${rutaPalabra(de)}`, { force: true });
}

/** Anota una búsqueda pagada en Lider; devuelve false si ya se llegó al tope del ciclo. */
export async function reservarBusqueda(tope: number, ciclo: string): Promise<boolean> {
  const marca = `${Date.now()}-${randomUUID()}`;
  if (enVercel) {
    const prefijo = `usos-lider/${ciclo}/`;
    // El tope es menor que una página de resultados (1.000), no hace falta paginar.
    if ((await list({ prefix: prefijo })).blobs.length >= tope) return false;
    await put(prefijo + marca, "1", { access: "private" });
  } else {
    const carpeta = `${LOCAL}/usos-lider/${ciclo}`;
    await mkdir(carpeta, { recursive: true });
    if ((await readdir(carpeta)).length >= tope) return false;
    await writeFile(`${carpeta}/${marca}`, "1");
  }
  return true;
}
