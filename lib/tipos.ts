export type SuperId = "lider" | "jumbo";
export const SUPERS: { id: SuperId; nombre: string }[] = [
  { id: "lider", nombre: "Lider" },
  { id: "jumbo", nombre: "Jumbo" },
];

export type Unidad = "kg" | "L" | "un";

export type Producto = {
  super: SuperId;
  id: string;
  nombre: string;
  marca: string;
  imagen: string | null;
  url: string;
  /** Precio que se paga hoy, en CLP. */
  precio: number;
  /** Precio normal, sólo si hoy está en oferta. */
  precioNormal: number | null;
  /** Precio por kg, litro o unidad; null si no se pudo deducir el formato. */
  precioUnidad: { valor: number; unidad: Unidad } | null;
  formato: string | null;
  /** Ofertas con condición (tarjeta, lleva N); no están incluidas en `precio`. */
  ofertas: string[];
  disponible: boolean;
};

/** Lo que costaba lo más parecido en el otro súper al momento de elegir. */
export type Alternativa = { nombre: string; precio: number; precioUnidad: { valor: number; unidad: Unidad } };

export type Item = Producto & { cantidad: number; busqueda: string; alternativa?: Alternativa };
export type Lista = { id: string; nombre: string; creada: string; items: Item[] };

/** Dónde buscar a mano en la web de Lider, que no permite consultas automáticas. */
export const urlLider = (q: string) => `https://super.lider.cl/search?q=${encodeURIComponent(q)}`;

export const clave = (p: { super: SuperId; id: string }) => `${p.super}:${p.id}`;
export const total = (items: Item[]) => items.reduce((s, i) => s + i.precio * i.cantidad, 0);
export const clp = (n: number) => "$" + Math.round(n).toLocaleString("es-CL");
