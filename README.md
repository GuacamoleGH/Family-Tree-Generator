<p align="center">
  <img src="src/logo.png" width="82" alt="">
</p>

<h1 align="center">Raíces</h1>

<p align="center">
  Crea y explora tu árbol genealógico privado en español, desde el móvil o el ordenador.
</p>

<p align="center">
  <a href="https://raices.guacamolegh.es/">Abrir Raíces</a> ·
  <a href="BUILD.md#ubuntu-desktop-y-https">Instalar en Ubuntu</a> ·
  <a href="BUILD.md#actualización">Actualizar el servidor</a>
</p>

![Árbol de tres generaciones. Inés aparece con un halo verde y las parejas se agrupan sobre sus hijos.](docs/tree.png)

## Empieza tu árbol

Entra con tu correo o nombre de usuario y tu contraseña. Cada cuenta tiene su propio árbol.

1. Pulsa **Crear mi ficha** y escribe tu nombre. Si ya tienes un árbol en otro programa, elige **Importar GEDCOM** para revisar los datos antes de añadirlos.
2. Pulsa **+** en una tarjeta para añadir un familiar. Si ya tiene ficha, selecciónalo en **Vincular con** para evitar duplicados.
3. Marca tu ficha como **Yo**. Raíces calcula los parentescos desde esa persona y la destaca con un halo verde. Puedes cambiar la referencia en cualquier momento.

En la imagen, Inés ha marcado su ficha como **Yo**. Por eso Claudia aparece como su madre, Mateo como su tío y Sofía como su prima hermana.

## Explora las ramas

| Para… | Usa… |
| --- | --- |
| Encontrar a alguien | La búsqueda por nombre o apellidos. Escribe «sofia» para encontrar a Sofía. |
| Ver u ocultar familiares | Las flechas superiores para antepasados, las laterales para hermanos, en ambos sentidos, y las inferiores para descendientes. El botón de comprimir deja solo a ti y a tus padres. |
| Recuperar una rama | La misma flecha o **Expandir todo** si quieres abrirlas todas. |
| Moverte por el árbol | Arrastra el fondo. Usa la rueda, dos dedos o los controles de zoom. |
| Volver a tu ficha | **Volver a mí** en la esquina inferior derecha. |

Al plegar los padres de una persona, también se ocultan sus hermanos y las ramas de estos. La tarjeta pulsada se mantiene en su sitio mientras el árbol se reorganiza.

Las tarjetas azules y rosas distinguen a hombres y mujeres. El gris indica que no se ha especificado el sexo. Una línea discontinua entre dos miembros de una pareja indica separación o divorcio. Entre progenitor e hijo, indica adopción.

<details>
<summary>Ver la búsqueda por nombre</summary>

![La búsqueda «sofia» encuentra a Sofía Ruiz y muestra su año de nacimiento.](docs/search.png)

</details>

## Fichas y relaciones

En el móvil, toca una tarjeta para seleccionarla y vuelve a tocarla para abrir la ficha. En el ordenador basta un clic.

<p align="center">
  <img src="docs/mobile.png" width="35%" alt="Árbol en el móvil con el tema claro">
  &nbsp;&nbsp;
  <img src="docs/person.png" width="35%" alt="Ficha de Inés abierta debajo de la tarjeta seleccionada">
</p>

- **Fechas y lugares.** Puedes escribir una fecha completa, solo el año o una aproximación como «hacia 1950». Los lugares admiten texto libre y ofrecen sugerencias desde dos letras si el servidor tiene GeoNames.
- **Familiares.** Al añadir un hermano puedes editar los apellidos y el lugar de nacimiento sugeridos. Al añadir una pareja, revisa qué hijos tienen en común antes de guardar.
- **Correcciones.** En **Relaciones directas**, pulsa un nombre para abrir su ficha o los tres puntos para cambiar el tipo de relación. **Desvincular** conserva ambas fichas.
- **Recuperación.** Usa **Deshacer** para revertir el último cambio o **Papelera** para recuperar una ficha eliminada. Si el árbol está vacío, abre la papelera desde el menú de usuario.

En **Ajustes** puedes elegir un fondo liso o con puntos y mostrar las fechas en formato numérico o con el mes escrito.

## Importar y exportar

Al importar un GEDCOM, Raíces añade las fichas al árbol actual. Revisa los apellidos y los posibles duplicados antes de confirmar. Las fichas no se fusionan automáticamente.

| Formato | Uso |
| --- | --- |
| GEDCOM 5.5.1 y 7 | Importar o exportar datos genealógicos entre programas. Las fotos quedan fuera del archivo. |
| ZIP | Descargar el árbol en JSON con la papelera, un GEDCOM 7 del árbol activo y las fotos. |
| PNG y PDF | Guardar o imprimir el gráfico completo con nombres, parentescos y años. |

Consulta los [datos compatibles con GEDCOM](BUILD.md#intercambio-de-datos) y cómo hacer una [copia completa del servidor](BUILD.md#copias-rotación-y-restauración).

## Desarrollo local

Raíces usa React, TypeScript y Vite para la interfaz, y PocketBase con SQLite para almacenar los datos. Necesitas **Node.js 24** y Git para iniciar el proyecto en tu equipo.

```bash
git clone https://github.com/GuacamoleGH/Family-Tree-Generator.git
cd Family-Tree-Generator
npm ci
npm run setup
npm run dev
```

Abre [127.0.0.1:5173](http://127.0.0.1:5173). El entorno local permite crear cuentas de prueba sin configurar correo. Para cargar las sugerencias de lugares, ejecuta `node scripts/geonames.mjs` en otra terminal desde la misma carpeta.

Usa `npm test` para las pruebas unitarias o `npm run verify` para la [verificación completa](BUILD.md#verificación), que requiere Chrome.

## Servidor y actualizaciones

Para una instalación nueva, sigue la [guía de Ubuntu y Docker Compose](BUILD.md#ubuntu-desktop-y-https).

Si Raíces **ya está en marcha**, entra en la carpeta de `compose.yaml` en el servidor. Comprueba que estás en la rama `main` y que tienes espacio suficiente para una copia completa antes de ejecutar la actualización.

```bash
git pull --ff-only origin main && bash scripts/actualizar.sh
```

El script construye la imagen, detiene brevemente el servicio para guardar una copia en `backups/`, arranca la nueva versión, actualiza GeoNames y comprueba la web pública. Conserva tu `.env` y el volumen de datos.

| Tarea | Comando |
| --- | --- |
| Comprobar la web y el índice sin reiniciar | `bash scripts/actualizar.sh --check` |
| Cargar o actualizar solo los lugares | `docker compose exec -T raices node scripts/geonames.mjs` |
| Comprobar solo el índice de lugares | `docker compose exec -T raices node scripts/geonames.mjs --check` |

La [guía de administración](BUILD.md) incluye la configuración del correo, las sesiones, las copias y la restauración.

Las sugerencias usan datos adaptados de [GeoNames](https://www.geonames.org/) bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Todas las capturas muestran datos ficticios.
