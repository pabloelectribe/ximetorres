# Superxime

Comparador de Lider y Jumbo: buscar, armar un carrito por supermercado y guardar cada versión de la lista.

- **Jumbo**: `lib/jumbo.ts` lee la página pública de búsqueda de jumbo.cl.
- **Lider**: su web bloquea consultas automáticas (captcha), así que el producto se anota a mano. Lo ya guardado reaparece al buscar.
- **Listas**: cada versión es un JSON inmutable en Vercel Blob privado (`lib/almacen.ts`). En desarrollo se guardan en `.datos/`.
- El carrito en curso vive en el navegador hasta que se guarda.

```bash
npm install
npm run dev
npm test
```
