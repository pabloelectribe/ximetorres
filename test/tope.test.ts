import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { reservarBusqueda } from "../lib/almacen.ts";

test("corta al llegar al tope y se reinicia el mes siguiente", async () => {
  delete process.env.VERCEL;
  delete process.env.BLOB_READ_WRITE_TOKEN;
  process.chdir(await mkdtemp(join(tmpdir(), "tope-")));
  const enero = new Date("2027-01-31T12:00:00Z");
  assert.equal(await reservarBusqueda(2, enero), true);
  assert.equal(await reservarBusqueda(2, enero), true);
  assert.equal(await reservarBusqueda(2, enero), false);
  assert.equal(await reservarBusqueda(2, new Date("2027-02-01T00:00:00Z")), true);
});
