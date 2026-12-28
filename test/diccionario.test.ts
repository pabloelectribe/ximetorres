import { test } from "node:test";
import assert from "node:assert/strict";
import { traducir } from "../lib/diccionario.ts";

test("usa las palabras de la casa sólo cuando vienen completas", () => {
  const propias = [{ de: "tallarines", a: "spaghetti" }, { de: "te", a: "té negro" }];
  assert.equal(traducir("  Tallarines Lucchetti ", propias), "spaghetti lucchetti");
  assert.equal(traducir("aceite", propias), "aceite");
  assert.equal(traducir("té", propias), "té negro");
});
