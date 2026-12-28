"use client";
import { useEffect, useState, type FormEvent } from "react";
import { precioPorUnidad } from "@/lib/formato";
import { SUPERS, clave, clp, total, urlLider, type Item, type Lista, type Producto } from "@/lib/tipos";

type Resultado = { estado: "cargando" | "listo" | "error"; productos: Producto[] };
const GUARDADO = "carrito-v1";

const normal = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

function masBarato(productos: Producto[]) {
  // Sólo se comparan productos con la misma unidad (kg con kg, litro con litro).
  const mejor = new Map<string, Producto>();
  for (const p of productos) {
    if (!p.precioUnidad || !p.disponible) continue;
    const m = mejor.get(p.precioUnidad.unidad);
    if (!m || p.precioUnidad.valor < m.precioUnidad!.valor) mejor.set(p.precioUnidad.unidad, p);
  }
  return mejor;
}

export default function Pagina() {
  const [texto, setTexto] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [res, setRes] = useState<Resultado>({ estado: "cargando", productos: [] });
  const [items, setItems] = useState<Item[] | null>(null);
  const [listas, setListas] = useState<Lista[]>([]);
  const [nombre, setNombre] = useState("");
  const [aviso, setAviso] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    try {
      setItems(JSON.parse(localStorage.getItem(GUARDADO) ?? "[]"));
    } catch {
      setItems([]);
    }
    cargarListas();
  }, []);
  useEffect(() => {
    if (items) localStorage.setItem(GUARDADO, JSON.stringify(items));
  }, [items]);

  async function cargarListas() {
    const r = await fetch("/api/listas").then((r) => r.json()).catch(() => ({ error: "Sin conexión." }));
    if (r.error) setAviso(r.error);
    else setListas(r.listas);
  }

  async function pedir(q: string, control: AbortController) {
    setRes({ estado: "cargando", productos: [] });
    try {
      const r = await fetch(`/api/buscar?q=${encodeURIComponent(q)}`, { signal: control.signal });
      if (!r.ok) throw new Error();
      const { productos } = await r.json();
      setRes({ estado: "listo", productos });
    } catch {
      if (!control.signal.aborted) setRes({ estado: "error", productos: [] });
    }
  }

  useEffect(() => {
    if (!busqueda) return;
    const control = new AbortController();
    pedir(busqueda, control);
    return () => control.abort();
  }, [busqueda]);

  const carrito = items ?? [];
  const cambiar = (p: Producto, delta: number) =>
    setItems((xs) => {
      const lista = xs ?? [];
      const existe = lista.find((i) => clave(i) === clave(p));
      if (!existe) return delta > 0 ? [...lista, { ...p, cantidad: 1, busqueda }] : lista;
      return lista
        .map((i) => (i === existe ? { ...i, cantidad: i.cantidad + delta } : i))
        .filter((i) => i.cantidad > 0);
    });

  async function guardar() {
    setGuardando(true);
    const r = await fetch("/api/listas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre, items: carrito }),
    }).then((r) => r.json()).catch(() => ({ error: "Sin conexión." }));
    setGuardando(false);
    if (r.error) return setAviso(r.error);
    setListas((l) => [r.lista, ...l]);
    setNombre("");
    setAviso(`Guardada: ${r.lista.nombre}`);
  }

  function abrir(l: Lista) {
    if (carrito.length && !confirm("Esto reemplaza los carritos actuales. ¿Abrir la lista guardada?")) return;
    setItems(l.items);
    setAviso(`Abierta: ${l.nombre}. Los precios son los del día en que se guardó.`);
  }

  // Productos de Lider ya anotados (carrito y listas guardadas, de más nuevo a más viejo) que calzan con la búsqueda.
  const palabras = normal(busqueda).split(/\s+/);
  const deLider = [
    ...new Map(
      [...carrito, ...listas.flatMap((l) => l.items)]
        .filter((i) => i.super === "lider" && palabras.every((p) => normal(`${i.nombre} ${i.busqueda}`).includes(p)))
        .reverse()
        .map((i) => [i.id, i] as const),
    ).values(),
  ];
  const mejores = masBarato([...deLider, ...res.productos]);
  const terminos = [...new Set(carrito.map((i) => i.busqueda))];

  return (
    <main>
      <h1>El súper de Xime</h1>
      <form className="buscador" onSubmit={(e) => { e.preventDefault(); if (texto.trim().length > 1) setBusqueda(texto.trim()); }}>
        <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)}
          placeholder="¿Qué necesitas? leche, arroz, detergente…" aria-label="Buscar productos" autoFocus />
        <button>Buscar</button>
      </form>
      <p role="status">{aviso}</p>

      {busqueda && (
        <section>
          <h2>Resultados para “{busqueda}”</h2>
          <div className="columnas">
            <div>
              <h3>Lider</h3>
              <AnotarLider key={busqueda} busqueda={busqueda} agregar={(p) => cambiar(p, 1)} />
              {deLider.length > 0 && <p><small>Anotados antes, con el precio de ese día:</small></p>}
              <Productos productos={deLider} carrito={carrito} mejores={mejores} cambiar={cambiar} />
            </div>
            <div>
              <h3>Jumbo</h3>
              {res.estado === "cargando" && <p>Buscando…</p>}
              {res.estado === "error" && (
                <p>No pudimos consultar Jumbo. <button onClick={() => pedir(busqueda, new AbortController())}>Reintentar</button></p>
              )}
              {res.estado === "listo" && !res.productos.length && <p>Sin resultados.</p>}
              <Productos productos={res.productos} carrito={carrito} mejores={mejores} cambiar={cambiar} />
            </div>
          </div>
        </section>
      )}

      <section>
        <h2>Carritos</h2>
        <div className="columnas">
          {SUPERS.map((s) => {
            const suyos = carrito.filter((i) => i.super === s.id);
            return (
              <div key={s.id}>
                <h3>{s.nombre}: {clp(total(suyos))}</h3>
                {!suyos.length && <p>Todavía no hay productos.</p>}
                <ul className="carrito">
                  {suyos.map((i) => (
                    <li key={i.id}>
                      <a href={i.url} target="_blank" rel="noreferrer">{i.nombre}</a>
                      <span>{clp(i.precio * i.cantidad)}</span>
                      <Cantidad item={i} cambiar={cambiar} />
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        {carrito.length > 0 && (
          <>
            <h3>¿Dónde conviene cada cosa?</h3>
            <ul>
              {terminos.map((t) => {
                const grupo = carrito.filter((i) => i.busqueda === t);
                const enAmbos = SUPERS.every((s) => grupo.some((i) => i.super === s.id));
                const ganadores = [...masBarato(grupo).values()].filter((g) =>
                  SUPERS.every((s) => grupo.some((i) => i.super === s.id && i.precioUnidad?.unidad === g.precioUnidad!.unidad)));
                return (
                  <li key={t}>
                    <strong>{t}</strong>:{" "}
                    {ganadores.length
                      ? ganadores.map((g) => `${SUPERS.find((s) => s.id === g.super)!.nombre}, ${g.nombre} (${clp(g.precioUnidad!.valor)} por ${g.precioUnidad!.unidad})`).join("; ")
                      : enAmbos ? "no se puede comparar, los formatos son distintos" : "agrega uno de cada súper para comparar"}
                  </li>
                );
              })}
            </ul>
            <form className="guardar" onSubmit={(e) => { e.preventDefault(); guardar(); }}>
              <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80}
                placeholder="Nombre, ej: compra del mes" aria-label="Nombre de la lista" />
              <button disabled={guardando}>{guardando ? "Guardando…" : "Guardar versión"}</button>
              <button type="button" onClick={() => confirm("¿Vaciar los dos carritos?") && setItems([])}>Vaciar</button>
            </form>
          </>
        )}
      </section>

      <section>
        <h2>Listas guardadas</h2>
        {!listas.length && <p>Aún no hay listas guardadas.</p>}
        <ul>
          {listas.map((l) => (
            <li key={l.id}>
              <details>
                <summary>
                  <strong>{l.nombre}</strong> {new Date(l.creada).toLocaleString("es-CL", { dateStyle: "medium", timeStyle: "short" })}{" · "}
                  {SUPERS.map((s) => `${s.nombre} ${clp(total(l.items.filter((i) => i.super === s.id)))}`).join(" · ")}
                </summary>
                <div className="columnas">
                  {SUPERS.map((s) => (
                    <div key={s.id}>
                      <h3>{s.nombre}</h3>
                      <ul className="compra">
                        {l.items.filter((i) => i.super === s.id).map((i) => (
                          <li key={i.id}>
                            <label><input type="checkbox" /> {i.cantidad} × {i.nombre} <small>{clp(i.precio * i.cantidad)}</small></label>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
                <button onClick={() => abrir(l)}>Usar como carrito</button>
              </details>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

function Cantidad({ item, cambiar }: { item: Item; cambiar: Cambiar }) {
  return (
    <span className="cantidad">
      <button onClick={() => cambiar(item, -1)} aria-label={`Quitar uno de ${item.nombre}`}>−</button>
      {item.cantidad}
      <button onClick={() => cambiar(item, 1)} aria-label={`Agregar otro ${item.nombre}`}>+</button>
    </span>
  );
}

type Cambiar = (p: Producto, d: number) => void;

function Productos({ productos, carrito, mejores, cambiar }: {
  productos: Producto[]; carrito: Item[]; mejores: Map<string, Producto>; cambiar: Cambiar;
}) {
  return (
    <ul className="productos">
      {productos.map((p) => {
        const enCarrito = carrito.find((i) => clave(i) === clave(p));
        const u = p.precioUnidad;
        return (
          <li key={p.id}>
            {p.imagen && <img src={p.imagen} alt="" width={80} height={80} loading="lazy" />}
            <div>
              {p.marca && <small>{p.marca}</small>}
              <a href={p.url} target="_blank" rel="noreferrer">{p.nombre}</a>
              <div><strong>{clp(p.precio)}</strong> {p.precioNormal && <s>{clp(p.precioNormal)}</s>}</div>
              <small>{[p.formato, u && `${clp(u.valor)} por ${u.unidad}`].filter(Boolean).join(" · ")}</small>
              {p.ofertas.map((o) => <small key={o}>{o}</small>)}
              {u && mejores.get(u.unidad) === p && <mark>Más barato por {u.unidad}</mark>}
              {!p.disponible ? <em>Sin stock</em> : enCarrito
                ? <Cantidad item={enCarrito} cambiar={cambiar} />
                : <button onClick={() => cambiar(p, 1)}>Agregar</button>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function AnotarLider({ busqueda, agregar }: { busqueda: string; agregar: (p: Producto) => void }) {
  const [nombre, setNombre] = useState("");
  const [precio, setPrecio] = useState("");
  const valor = Number(precio.replace(/\D/g, ""));
  function enviar(e: FormEvent) {
    e.preventDefault();
    if (!nombre.trim() || !valor) return;
    agregar({
      // Mismo nombre y precio = mismo producto; si cambió el precio, es una anotación nueva.
      super: "lider", id: `${normal(nombre)}|${valor}`, nombre: nombre.trim(), marca: "", imagen: null,
      url: urlLider(nombre.trim()), precio: valor, precioNormal: null, ofertas: [], disponible: true,
      ...precioPorUnidad(nombre, valor),
    });
    setNombre("");
    setPrecio("");
  }
  return (
    <form className="anotar" onSubmit={enviar}>
      <p><a href={urlLider(busqueda)} target="_blank" rel="noreferrer">Ver “{busqueda}” en Lider</a> y anota aquí el que te sirva:</p>
      <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={150} required
        placeholder="Nombre con formato, ej: Leche Colun 1 L" aria-label="Nombre del producto en Lider" />
      <input value={precio} onChange={(e) => setPrecio(e.target.value)} inputMode="numeric" required
        placeholder="Precio" aria-label="Precio en Lider" />
      <button>Agregar</button>
    </form>
  );
}
