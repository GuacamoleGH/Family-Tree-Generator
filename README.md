# Raíces

Árbol genealógico privado con React, TypeScript, Vite y PocketBase 0.40.6. Interfaz en castellano.

## Desarrollo

Con Node 24, ejecuta `npm ci`, `npm run setup` y `npm run dev`. Abre http://127.0.0.1:5173. Copia `.env.example` a `.env` para cambiar las opciones. Reinicia después de modificarlas. El servidor local permite registros sin verificación para probar sin SMTP.

## Verificación

Ejecuta `node scripts/check.mjs` para probar permisos con cuentas ficticias. Para la interfaz usa `npm run build` y `npm run e2e` con Chrome instalado. Las pruebas usan bases temporales en `.tmp`.

## Personas y privacidad

Solo se exige el nombre. Añade o vincula familiares desde la ficha. Las sugerencias de apellidos se pueden editar. Las fechas conservan su precisión y admiten «hacia», «antes de» y «después de». Usa el selector de foto para recortar imágenes de hasta 10 MB. El servidor guarda archivos protegidos de hasta 2 MiB.

Cada cuenta tiene un documento de árbol en SQLite. El servidor comprueba la propiedad, la versión, las referencias, los ciclos y los duplicados. Conserva una versión anterior para deshacer y mantiene las relaciones de la papelera. Ejecuta `npm test` para las pruebas unitarias.

## Navegación

Pulsa una ficha para abrir sus datos o marca una persona como «Yo». Busca por nombre o apellidos, arrastra para desplazarte y usa la rueda o dos dedos para acercar. Las flechas de cada ficha controlan ascendientes, descendientes, hermanos y parejas. Se reserva el espacio de las ramas ocultas. La línea rosa une parejas y las líneas discontinuas de filiación indican adopción.

El parentesco se calcula respecto a «Yo» por distancia al antepasado común. Se comparan también las rutas por pareja y se elige la más corta. En un empate se prefiere la filiación. Si faltan conexiones se indica en la tarjeta.

## Intercambio de datos

Desde **Archivos** puedes importar un GEDCOM UTF-8 5.5.1 o 7 generado por un programa compatible. Para traer datos de FamilySearch, sincroniza la rama deseada en ese programa, exporta a `.ged` y revisa aquí los apellidos, duplicados y avisos. Nunca se fusionan fichas automáticamente. La flecha **Deshacer** revierte toda la importación antes de la siguiente edición.

Se intercambian personas, filiaciones, parejas, nacimiento, defunción, notas personales y lugares. El soporte es parcial. Se omiten fuentes, citas, multimedia externa, eventos adicionales y calendarios o rangos no representables. Las etiquetas propias `_APE1`, `_APE2`, `_ESTADO` y `_RAICES` conservan detalles que otros programas pueden ignorar. Un archivo GEDCOM no contiene las imágenes.

El ZIP incluye el documento JSON con papelera, GEDCOM 7 del árbol activo y los retratos. El PNG y el PDF resumen el árbol completo con nombres, parentescos y fechas, sin fotos. Para árboles muy grandes se reduce la resolución. Guarda las descargas en un lugar privado. La copia del servidor incluye también las cuentas y la versión anterior.
