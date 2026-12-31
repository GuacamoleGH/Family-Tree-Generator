# Raíces

Árbol genealógico privado con React, TypeScript, Vite y PocketBase 0.40.6. Interfaz en castellano.

## Desarrollo

Con Node 24, ejecuta `npm ci`, `npm run setup` y `npm run dev`. Abre http://127.0.0.1:5173. Copia `.env.example` a `.env` para cambiar las opciones. Reinicia después de modificarlas. El servidor local permite registros sin verificación para probar sin SMTP.

## Verificación

Ejecuta `node scripts/check.mjs` para probar permisos con cuentas ficticias. Para la interfaz usa `npm run build` y `npm run e2e` con Chrome instalado. Las pruebas usan bases temporales en `.tmp`.
