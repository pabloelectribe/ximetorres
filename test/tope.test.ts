import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { reservarBusqueda } from "../lib/almacen.ts";
import { cicloApify } from "../lib/lider.ts";

test("corta al llegar al tope y se reinicia al cambiar el ciclo", async () => {
  delete process.env.VERCEL;
  delete process.env.BLOB_READ_WRITE_TOKEN;
  process.chdir(await mkdtemp(join(tmpdir(), "tope-")));
  assert.equal(await reservarBusqueda(2, "2027-01-14"), true);
  assert.equal(await reservarBusqueda(2, "2027-01-14"), true);
  assert.equal(await reservarBusqueda(2, "2027-01-14"), false);
  assert.equal(await reservarBusqueda(2, "2027-02-14"), true);
});

test("usa el ciclo de Apify y, si falla, el mes calendario", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ data: { monthlyUsageCycle: { startAt: "2027-01-14T00:00:00.000Z", endAt: "2027-02-13T23:59:59.999Z" } } }));
  assert.deepEqual(await cicloApify("x"), { id: "2027-01-14", renueva: "2027-02-14T00:00:00.000Z" });
  t.mock.method(globalThis, "fetch", async () => new Response("", { status: 500 }));
  t.mock.method(console, "error", () => {});
  assert.deepEqual(await cicloApify("x", new Date("2027-03-05T00:00:00Z")), { id: "2027-03", renueva: null });
});
