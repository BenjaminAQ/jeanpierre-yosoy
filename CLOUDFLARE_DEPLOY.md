# Despliegue en Cloudflare Pages (comentarios compartidos sin base de datos)

Este proyecto está listo para **Cloudflare Pages** usando **Pages Functions + Cloudflare KV (plan gratuito)** para que cualquier persona publique su comentario y quede guardado permanentemente para todos los visitantes.

## Pasos en Cloudflare Dashboard

1. **Sube esta carpeta a GitHub** (o usa `npx wrangler pages deploy public`).
2. **Crea el proyecto en Cloudflare Pages**:
   - **Framework preset**: `None`
   - **Build command**: *(déjalo vacío)*
   - **Build output directory**: `public`
   - Cloudflare detectará automáticamente la carpeta `functions/` en la raíz del repositorio.
3. **Crea el espacio KV gratuito (sin base de datos SQL)**:
   - Ve a **Storage & Databases → KV** y crea un namespace llamado `COMMENTS_KV`.
   - Luego abre tu proyecto de Pages → **Settings → Functions → KV namespace bindings → Add binding**:
     - **Variable name**: `COMMENTS_KV`
     - **KV namespace**: selecciona `COMMENTS_KV`
   - Guarda y haz un nuevo deploy (Retry deployment).

Listo: `/api/comments` y `/api/comments/:id/applaud` guardarán todos los comentarios en Cloudflare KV y cualquier visitante del mundo podrá verlos.
