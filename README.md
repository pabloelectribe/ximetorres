# Superxime

Comparador de Lider y Jumbo: buscar, armar un carrito por supermercado y guardar cada versión de la lista.

- **Jumbo**: `lib/jumbo.ts` lee la página pública de búsqueda de jumbo.cl.
- **Lider**: su web bloquea consultas automáticas; los datos vienen del actor `moggedhq/lider-chile-scraper` de Apify (`lib/lider.ts`, pago por producto). Tope de 80 búsquedas por ciclo de cobro de Apify. Requiere la variable `APIFY_TOKEN`; sin ella, o si falla, el producto se anota a mano.
- **Listas**: cada versión es un JSON inmutable en Vercel Blob privado (`lib/almacen.ts`). En desarrollo se guardan en `.datos/`.
- El carrito en curso vive en el navegador hasta que se guarda.

```bash
npm install
npm run dev
npm test
```
