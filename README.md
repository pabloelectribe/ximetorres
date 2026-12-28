# Superxime

Comparador de Lider y Jumbo: buscar, armar un carrito por supermercado y guardar cada versión de la lista.

- **Jumbo**: `lib/jumbo.ts` lee la página pública de búsqueda de jumbo.cl.
- **Lider**: su web bloquea consultas automáticas; los datos vienen del actor `moggedhq/lider-chile-scraper` de Apify (`lib/lider.ts`, pago por producto). Tope de 80 búsquedas por ciclo de cobro de Apify. Requiere la variable `APIFY_TOKEN`; sin ella, o si falla, el producto se anota a mano.
- **Listas**: cada versión es un JSON inmutable en Vercel Blob privado (`lib/almacen.ts`). En desarrollo se guardan en `.datos/`.
- El carrito en curso vive en el navegador hasta que se guarda.
- **Resultados**: máximo 10 por súper, sin lo que no calza con la búsqueda; el mismo producto en ambos se muestra lado a lado (`lib/ordenar.ts`). Cada búsqueda de Lider se reutiliza durante un día.

Publicado en <https://superxime.vercel.app>.

## Versiones

Todas del 28-12-2026. El código entre paréntesis es el último commit de cada una.

| Versión | Qué trae |
|---|---|
| **0.1** Comparador (`be1160f`) | Buscador de Lider y Jumbo, un carrito por súper, listas guardadas y su detalle como lista de compras. |
| **0.2** Lider automático (`34bb9fa`) | Resultados de Lider a través de Apify, anotación manual de respaldo y tope de 80 búsquedas por ciclo. |
| **0.3** Extractor de supermercado (`242ee7e`) | Productos propios de Lider con stock, ofertas y precio por unidad. Se probó filtrar por comuna y se volvió al buscador simple. |
| **0.4** Diseño (`2a5a727`) | Estilo tipo marketplace, logos de cada súper, logo propio, buscador grande y comparación contra comprar todo en un solo súper. |
| **0.5** Ajustes de uso (`f1c2855`) | Borrar listas, fotos livianas, filtro y máximo de resultados, productos coincidentes lado a lado, "más barato" destacado y mensaje de espera. |
| **0.6** Búsqueda en casa (`1479676`) | Entiende "confort", "coca zero" y "yogur" como los escribe cada tienda, muestra primero lo que de verdad es lo buscado y cuántas búsquedas de Lider quedan. |
| **0.7** Diccionario de la casa | Se le enseñan palabras desde la app ("cuando escriba X, busca Y"). Las que vienen incluidas están en `lib/diccionario.ts`. |
| **0.8** Dos estrellas (`e3b39db`) | En cada búsqueda se destacan sólo el envase más barato (verde) y el más barato por kilo o litro (morado). |

## Desarrollo

```bash
npm install
npm run dev
npm test
```
