"use client";
import { useEffect, useState, type FormEvent } from "react";
import { comparar, equivalente } from "@/lib/comparar";
import { BASE, traducir, type Palabra } from "@/lib/diccionario";
import { precioPorUnidad } from "@/lib/formato";
import { calza, destacados, emparejar } from "@/lib/ordenar";
import { SUPERS, clave, clp, total, urlLider, type Item, type Lista, type Producto, type SuperId } from "@/lib/tipos";

type Resultado = { estado: "cargando" | "listo" | "error" | "sin-configurar" | "tope"; productos: Producto[]; renueva?: string | null };
const CARGANDO: Resultado = { estado: "cargando", productos: [] };
const GUARDADO = "carrito-v1";

const normal = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

type Estrellas = ReturnType<typeof destacados>;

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
  const [res, setRes] = useState<Record<SuperId, Resultado>>({ lider: CARGANDO, jumbo: CARGANDO });
  const [items, setItems] = useState<Item[] | null>(null);
  const [listas, setListas] = useState<Lista[]>([]);
  const [nombre, setNombre] = useState("");
  const [aviso, setAviso] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [propias, setPropias] = useState<Palabra[]>([]);
  const [cupo, setCupo] = useState<{ quedan: number; tope: number; renueva: string | null } | null>(null);

  useEffect(() => {
    try {
      setItems(JSON.parse(localStorage.getItem(GUARDADO) ?? "[]"));
    } catch {
      setItems([]);
    }
    cargarListas();
    fetch("/api/diccionario").then((r) => r.json()).then((r) => r.palabras && setPropias(r.palabras)).catch(() => {});
  }, []);
  useEffect(() => {
    if (items) localStorage.setItem(GUARDADO, JSON.stringify(items));
  }, [items]);

  async function cargarListas() {
    const r = await fetch("/api/listas").then((r) => r.json()).catch(() => ({ error: "Sin conexión." }));
    if (r.error) setAviso(r.error);
    else setListas(r.listas);
  }

  async function pedir(q: string, id: SuperId, control: AbortController) {
    const poner = (r: Resultado) => setRes((x) => ({ ...x, [id]: r }));
    poner(CARGANDO);
    try {
      const r = await fetch(`/api/buscar?super=${id}&q=${encodeURIComponent(q.toLowerCase())}`, { signal: control.signal });
      if (r.status === 503) return poner({ estado: "sin-configurar", productos: [] });
      if (r.status === 429) return poner({ estado: "tope", productos: [], renueva: (await r.json()).renueva });
      if (!r.ok) throw new Error();
      poner({ estado: "listo", productos: (await r.json()).productos });
    } catch {
      if (!control.signal.aborted) poner({ estado: "error", productos: [] });
    }
  }

  useEffect(() => {
    if (!busqueda) return;
    const control = new AbortController();
    SUPERS.forEach((s) => pedir(busqueda, s.id, control));
    return () => control.abort();
  }, [busqueda]);

  // Anota junto a cada producto elegido su equivalente del otro súper, apenas llegan los resultados.
  useEffect(() => {
    if (!items) return;
    let cambio = false;
    const nuevos = items.map((i) => {
      if (i.alternativa || i.busqueda !== busqueda) return i;
      const alternativa = equivalente(i, [...res.lider.productos, ...res.jumbo.productos]);
      if (!alternativa) return i;
      cambio = true;
      return { ...i, alternativa };
    });
    if (cambio) setItems(nuevos);
  }, [items, res, busqueda]);

  // Se vuelve a pedir cuando Lider termina de responder, porque esa búsqueda pudo gastar una.
  useEffect(() => {
    if (res.lider.estado === "cargando" && busqueda) return;
    fetch("/api/cupo").then((r) => (r.ok ? r.json() : null)).then(setCupo).catch(() => {});
  }, [res.lider.estado, busqueda]);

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

  async function borrar(l: Lista) {
    if (!confirm(`¿Borrar la lista “${l.nombre}”?`)) return;
    const r = await fetch(`/api/listas?id=${l.id}`, { method: "DELETE" }).then((r) => r.json()).catch(() => ({ error: "Sin conexión." }));
    if (r.error) return setAviso(r.error);
    setListas((xs) => xs.filter((x) => x.id !== l.id));
    setAviso(`Borrada: ${l.nombre}`);
  }

  function abrir(l: Lista) {
    if (carrito.length && !confirm("Esto reemplaza los carritos actuales. ¿Abrir la lista guardada?")) return;
    setItems(l.items);
    setAviso(`Abierta: ${l.nombre}. Los precios son los del día en que se guardó.`);
  }

  const { lider, jumbo } = res;
  // Sin resultados automáticos de Lider, se muestran los productos ya anotados o guardados que calzan.
  const palabras = normal(busqueda).split(/\s+/);
  const antes = lider.estado === "listo" || lider.estado === "cargando" ? [] : [
    ...new Map(
      [...carrito, ...listas.flatMap((l) => l.items)]
        .filter((i) => i.super === "lider" && palabras.every((p) => normal(`${i.nombre} ${i.busqueda}`).includes(p)))
        .reverse()
        .map((i) => [i.id, i] as const),
    ).values(),
  ];
  const todos = [...lider.productos, ...antes, ...jumbo.productos];
  const exactos = todos.filter((p) => calza(p, busqueda));
  const estrellas = destacados(exactos.length ? exactos : todos);
  const pares = emparejar([...lider.productos], jumbo.productos);
  const emparejados = new Set(pares.flatMap((c) => [c.lider, c.jumbo]));
  const terminos = [...new Set(carrito.map((i) => i.busqueda))];

  return (
    <main>
      <header>
        <img src="/logo.svg" alt="" width={76} height={76} />
        <div>
          <h1>super<span>xime</span></h1>
          <p>El súper de Xime: Lider y Jumbo, lado a lado</p>
        </div>
      </header>
      <form className="buscador" onSubmit={(e) => { e.preventDefault(); if (texto.trim().length > 1) setBusqueda(traducir(texto, propias)); }}>
        <span aria-hidden="true">🔎</span>
        <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)}
          placeholder="¿Qué necesitas? leche, arroz, detergente…" aria-label="Buscar productos" autoFocus />
        <button>Buscar</button>
      </form>
      <p role="status">{aviso}</p>

      {busqueda && (
        <section>
          <h2>Resultados para “{busqueda}”</h2>
          <p className="leyenda">
            <span className="envase">★ Envase más barato</span>
            <span className="medida">★ Más barato por kilo o litro</span>
          </p>
          <div className="columnas">
            {SUPERS.map((s) => <h3 key={s.id} className="marca"><Logo id={s.id} /></h3>)}
          </div>
          {pares.length > 0 && (
            <>
              <h3>El mismo producto en los dos</h3>
              <p><small>Misma marca y tamaño; confirma la variedad en el nombre.</small></p>
              {pares.map((c) => (
                <div className="columnas par" key={c.lider.id}>
                  {([c.lider, c.jumbo] as const).map((p) => {
                    const dif = (p === c.lider ? c.jumbo : c.lider).precio - p.precio;
                    return (
                      <Productos key={p.super} productos={[p]} carrito={carrito} cambiar={cambiar} estrellas={estrellas}
                        nota={dif > 0 ? `${clp(dif)} más barato que en ${p === c.lider ? "Jumbo" : "Lider"}` : dif === 0 ? "Mismo precio en los dos" : undefined} />
                    );
                  })}
                </div>
              ))}
              <h3>Otros resultados</h3>
            </>
          )}
          <div className="columnas">
            {SUPERS.map((s) => {
              const r = res[s.id];
              return (
                <div key={s.id}>
                  {r.estado === "cargando" && <Esperando lento={s.id === "lider"} />}
                  {r.estado === "error" && (
                    <p>No pudimos consultar {s.nombre}. <button onClick={() => pedir(busqueda, s.id, new AbortController())}>Reintentar</button></p>
                  )}
                  {r.estado === "tope" && <p>
                      Se usaron las 80 búsquedas automáticas en Lider de este ciclo.
                      {r.renueva && ` Vuelven el ${new Date(r.renueva).toLocaleDateString("es-CL", { day: "numeric", month: "long" })}.`}
                      {" "}Anota el producto a mano.
                    </p>}
                  {r.estado === "listo" && !r.productos.length && <p>{s.id === "lider" ? "El súper de Lider no tiene nada con esas palabras (los vendedores externos no se muestran)." : "Sin resultados."}</p>}
                  {r.estado === "listo" && r.productos.length > 0 && !r.productos.some((p) => calza(p, busqueda)) &&
                    <p><small>No hay nada exactamente como “{busqueda}” en {s.nombre}; esto es lo más cercano.</small></p>}
                  <Productos productos={r.productos.filter((p) => !emparejados.has(p))} carrito={carrito} estrellas={estrellas} cambiar={cambiar} />
                  {s.id === "lider" && antes.length > 0 && <p><small>Anotados antes, con el precio de ese día:</small></p>}
                  {s.id === "lider" && <Productos productos={antes} carrito={carrito} estrellas={estrellas} cambiar={cambiar} />}
                  {s.id === "lider" && r.estado !== "cargando" && (
                    <details open={r.estado !== "listo"}>
                      <summary>¿No está? Anótalo a mano</summary>
                      <AnotarLider key={busqueda} busqueda={busqueda} agregar={(p) => cambiar(p, 1)} />
                    </details>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section id="carritos">
        <h2>Carritos</h2>
        <div className="columnas">
          {SUPERS.map((s) => {
            const suyos = carrito.filter((i) => i.super === s.id);
            return (
              <div key={s.id}>
                <h3 className="marca"><Logo id={s.id} /> <span>{clp(total(suyos))}</span></h3>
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
            <Comparacion items={carrito} />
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
        <ul className="listas">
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
                      <h3 className="marca"><Logo id={s.id} /></h3>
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
                <Comparacion items={l.items} />
                <div className="acciones">
                  <button onClick={() => abrir(l)}>Usar como carrito</button>
                  <button className="secundario" onClick={() => borrar(l)}>Borrar lista</button>
                </div>
              </details>
            </li>
          ))}
        </ul>
      </section>
      <Diccionario propias={propias} cambiar={setPropias} />

      {cupo && (
        <p className="cupo">
          <small>
            Quedan {cupo.quedan} de {cupo.tope} búsquedas nuevas en Lider
            {cupo.renueva && `; se renuevan el ${new Date(cupo.renueva).toLocaleDateString("es-CL", { day: "numeric", month: "long" })}`}.
            Repetir una del mismo día no gasta.
          </small>
        </p>
      )}

      {carrito.length > 0 && (
        <a className="total" href="#carritos" aria-label="Ver carritos">
          {SUPERS.map((s) => (
            <span key={s.id}>{s.nombre} <strong>{clp(total(carrito.filter((i) => i.super === s.id)))}</strong></span>
          ))}
        </a>
      )}
    </main>
  );
}

function Diccionario({ propias, cambiar }: { propias: Palabra[]; cambiar: (p: Palabra[]) => void }) {
  const [de, setDe] = useState("");
  const [a, setA] = useState("");
  const [error, setError] = useState("");

  async function pedir(url: string, init: RequestInit) {
    const r = await fetch(url, init).then((r) => r.json()).catch(() => ({ error: "Sin conexión." }));
    setError(r.error ?? "");
    return r;
  }
  async function agregar(e: FormEvent) {
    e.preventDefault();
    const r = await pedir("/api/diccionario", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ de, a }) });
    if (r.error) return;
    cambiar([...propias.filter((p) => p.de !== r.palabra.de), r.palabra]);
    setDe("");
    setA("");
  }
  async function quitar(p: Palabra) {
    const r = await pedir(`/api/diccionario?de=${encodeURIComponent(p.de)}`, { method: "DELETE" });
    if (!r.error) cambiar(propias.filter((x) => x.de !== p.de));
  }

  return (
    <section>
      <h2>Diccionario de la casa</h2>
      <p><small>Si una palabra no encuentra lo que quieres, enséñale cómo buscarla.</small></p>
      <form className="guardar" onSubmit={agregar}>
        <input value={de} onChange={(e) => setDe(e.target.value)} maxLength={40} required
          placeholder="Cuando escriba… ej: tallarines" aria-label="Cuando escriba" />
        <input value={a} onChange={(e) => setA(e.target.value)} maxLength={40} required
          placeholder="busca… ej: spaghetti" aria-label="Busca" />
        <button>Agregar palabra</button>
      </form>
      <p role="status">{error}</p>
      <ul className="palabras">
        {propias.map((p) => (
          <li key={p.de}>
            <span>{p.de} → <strong>{p.a}</strong></span>
            <button className="secundario" onClick={() => quitar(p)} aria-label={`Quitar ${p.de}`}>×</button>
          </li>
        ))}
      </ul>
      <details>
        <summary>Palabras que ya entiende</summary>
        <ul className="palabras">
          {BASE.map((p) => <li key={p.de}><span>{p.de} → <strong>{p.a}</strong></span></li>)}
        </ul>
      </details>
    </section>
  );
}

function Esperando({ lento }: { lento: boolean }) {
  const [segundos, setSegundos] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSegundos((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    lento ? (
      <p className="espera">
        <img src="/logo.svg" alt="" width={56} height={56} />
        <span>
          <strong>Paciencia… dame unos segundos, estoy buscando 🛒</strong>
          <small>{segundos} s · la primera vez puede tardar un par de minutos; mientras, mira Jumbo.</small>
        </span>
      </p>
    ) : <p>Buscando…</p>
  );
}

function Comparacion({ items }: { items: Item[] }) {
  const { solo, separado, pares, sinPar } = comparar(items);
  return (
    <div className="comparacion">
      <h3>¿Cuánto habría costado en un solo súper?</h3>
      {pares.length === 0 ? <p>Todavía no hay productos con equivalente en el otro súper.</p> : (
        <>
          <dl>
            {SUPERS.map((s) => (
              <div key={s.id}>
                <dt>Todo en {s.nombre}</dt>
                <dd>{clp(solo[s.id])}</dd>
                <small>{solo[s.id] >= separado ? `Ahorras ${clp(solo[s.id] - separado)}` : `Gastas ${clp(separado - solo[s.id])} más al separar`}</small>
              </div>
            ))}
            <div>
              <dt>Como la armaste</dt>
              <dd>{clp(separado)}</dd>
              <small>{pares.length} de {items.length} productos comparados</small>
            </div>
          </dl>
          <details>
            <summary>Con qué se comparó (estimado a igual cantidad)</summary>
            <ul>
              {pares.map((p) => (
                <li key={clave(p.item)}>{p.item.nombre} → {p.otro.nombre}: {clp(p.costo)}</li>
              ))}
            </ul>
          </details>
        </>
      )}
      {sinPar.length > 0 && <p><small>Sin equivalente, fuera de la comparación: {sinPar.map((i) => i.nombre).join(", ")}.</small></p>}
    </div>
  );
}

function Logo({ id }: { id: SuperId }) {
  const nombre = SUPERS.find((s) => s.id === id)!.nombre;
  return <img className={`logo logo-${id}`} src={`/${id}.svg`} alt={nombre} />;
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

function Productos({ productos, carrito, estrellas, cambiar, nota }: {
  productos: Producto[]; carrito: Item[]; estrellas: Estrellas; cambiar: Cambiar; nota?: string;
}) {
  return (
    <ul className="productos">
      {productos.map((p) => {
        const enCarrito = carrito.find((i) => clave(i) === clave(p));
        const u = p.precioUnidad;
        const envase = estrellas.envase === p;
        const medida = estrellas.medida === p;
        return (
          <li key={p.id} className={envase ? "gana envase" : medida ? "gana medida" : undefined}>
            {envase && <p className="sello envase">★ Envase más barato: {clp(p.precio)}</p>}
            {medida && u && <p className="sello medida">★ Más barato por {u.unidad}: {clp(u.valor)}</p>}
            {p.imagen && <img src={p.imagen} alt="" width={80} height={80} loading="lazy" />}
            <div>
              {p.marca && <small>{p.marca}</small>}
              <a href={p.url} target="_blank" rel="noreferrer">{p.nombre}</a>
              <div><strong className="precio">{clp(p.precio)}</strong> {p.precioNormal && <s>{clp(p.precioNormal)}</s>}</div>
              <small>{[p.formato, u && `${clp(u.valor)} por ${u.unidad}`].filter(Boolean).join(" · ")}</small>
              {p.ofertas.map((o) => <small key={o}>{o}</small>)}
              {nota && <small className="nota">{nota}</small>}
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
