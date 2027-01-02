# Desarrollo y despliegue de Raíces

Árbol genealógico privado con React, TypeScript, Vite, PocketBase 0.40.6 y SQLite. Interfaz en castellano.

Para instalar la versión revisada en Ubuntu, ve a [despliegue](#ubuntu-desktop-y-https). Consulta también la [auditoría y las comprobaciones pendientes](docs/auditoria.md).

## Desarrollo

Con una versión actualizada de Node 24, ejecuta `npm ci`, `npm run setup` y `npm run dev`. Abre http://127.0.0.1:5173. Sin archivo de configuración, el servidor local permite registros sin verificación para probar sin SMTP. Para ajustes locales utiliza `.env.development.local` con `APP_URL=http://127.0.0.1:5173`. Si ese archivo no existe, el servidor admite un `.env` local anterior y se detiene si detecta una URL pública HTTPS. Separa los datos y las credenciales de producción de los de desarrollo.

## Verificación

Ejecuta `node scripts/check.mjs` para probar permisos con cuentas ficticias. Para la interfaz usa `npm run build` y `npm run e2e` con Chrome instalado. Las pruebas usan bases temporales en `.tmp`. La comprobación completa se lanza con `npm run verify`. Incluye verificación de correo y cambio de contraseña con SMTP local, recuperación de una copia, permisos, pruebas unitarias y navegación en Chrome con un árbol ficticio de 1.000 personas. También comprueba la configuración y arranca PocketBase con una copia aislada de los archivos de producción. Simula las cabeceras HTTPS del proxy, reinicia el servicio, comprueba los datos y descarga un ZIP grande. No ejecuta Docker. Deja libres los puertos de prueba 8123, 8125, 8126, 8137 y 8139.

El instalador descarga PocketBase para Windows x64, Linux x64/ARM64 o macOS x64/ARM64 y verifica el SHA-256. Para parar el servidor local pulsa Ctrl+C. El desarrollo usa `pb_data` y los puertos 5173 y 8090. Usa el puerto 5173 en el navegador. El despliegue de Compose tiene un volumen independiente.

## Acceso con correo o usuario

El correo sigue siendo necesario para registrar la cuenta, verificarla y recuperar la contraseña. El nombre de usuario es obligatorio en los nuevos registros con contraseña. Las cuentas antiguas pueden añadirlo en **Mi cuenta**, donde también se puede cambiar. Admite de 3 a 30 caracteres, con letras del alfabeto español, números, puntos, guiones y guiones bajos. Debe empezar por letra o número y es único sin distinguir mayúsculas. Para entrar, escribe el nombre o tu correo y la misma contraseña.

Las cuentas anteriores conservan el acceso por correo. Para entrar con un nombre de usuario también necesitan una contraseña, que se puede establecer desde **¿Has olvidado tu contraseña?** si el correo está configurado.

## Personas y privacidad

Solo se exige el nombre. Añade o vincula familiares desde la ficha. Las sugerencias de apellidos se pueden editar. Las fechas conservan su precisión y admiten «hacia», «antes de» y «después de». Usa el selector de foto para recortar imágenes de hasta 10 MB. El servidor guarda archivos protegidos de hasta 2 MiB.

Cada cuenta tiene un documento de árbol en SQLite. El servidor comprueba la propiedad, la versión, las referencias, los ciclos y los duplicados. Conserva una versión anterior para deshacer y mantiene las relaciones de la papelera. Ejecuta `npm test` para las pruebas unitarias.

## Navegación

Pulsa **+** para añadir un familiar. En pantallas táctiles, el primer toque sobre la tarjeta selecciona y el segundo abre la ficha. Busca por nombre o apellidos, arrastra para desplazarte y usa la rueda o dos dedos para acercar. Un halo verde identifica a «Yo». Las flechas controlan ascendientes, descendientes y hermanos. Entre dos hermanos hay una flecha para plegar hacia cada lado. El botón de comprimir deja solo a «Yo» y a sus padres. Desde ahí, cada flecha abre un solo paso de la rama. Lo plegado se conserva al editar el árbol. El árbol se reorganiza alrededor de la tarjeta pulsada al plegar. La línea de pareja es discontinua en casos de separación o divorcio. Las líneas discontinuas de filiación indican adopción. El ajuste automático mantiene al menos un 65 % de zoom. En árboles extensos puedes arrastrar para ver el resto.

El parentesco se calcula respecto a «Yo» por distancia al antepasado común. Se comparan también las relaciones políticas con nombre habitual. En un empate se prefiere la filiación. Si falta una referencia o no hay un término breve, se omite la etiqueta.

## Intercambio de datos

Desde **Importar** puedes importar un GEDCOM UTF-8 5.5.1 o 7 generado por un programa compatible. Para traer datos de FamilySearch, sincroniza la rama deseada en ese programa, exporta a `.ged` y revisa aquí los apellidos, duplicados y avisos. Nunca se fusionan fichas automáticamente. La flecha **Deshacer** revierte toda la importación antes de la siguiente edición.

Se intercambian personas, filiaciones, parejas, nacimiento, defunción, notas personales y lugares. El soporte es parcial. Se omiten fuentes, citas, multimedia externa, eventos adicionales y calendarios o rangos no representables. Las etiquetas propias `_APE1`, `_APE2`, `_ESTADO` y `_RAICES` conservan detalles que otros programas pueden ignorar. Un archivo GEDCOM no contiene las imágenes.

El ZIP incluye el documento JSON con papelera, GEDCOM 7 del árbol activo y los retratos. El PNG y el PDF resumen el árbol completo con nombres, parentescos y fechas, sin fotos. Para árboles muy grandes se reduce la resolución. Guarda las descargas en un lugar privado. La copia del servidor incluye también las cuentas y la versión anterior.

## Configuración

La plantilla `.env.example` está destinada a producción. Las altas están cerradas, la verificación está activada y los secretos se dejan en blanco. La plantilla sin completar detiene el arranque. Mantén `.env` fuera de Git y limita el acceso a tu usuario. Compose fija `PRODUCTION=true` y `NODE_ENV=production` se define en la imagen. Todos los booleanos admiten únicamente `true` o `false` en minúsculas.

Las variables de la terminal pueden prevalecer sobre el archivo. Evita imprimir `docker compose config` sin `--quiet`, el entorno del contenedor o sus datos de inspección. Un administrador de Docker puede consultar esas variables.

| Variable | Uso |
| --- | --- |
| `APP_URL` | Origen de la web. En producción usa HTTPS sin barra al final, por ejemplo `https://raices.guacamolegh.es`. |
| `REGISTRATION` | `true` permite nuevas altas. Pon `false` después de crear las cuentas deseadas. |
| `REQUIRE_VERIFICATION` | En producción usa `true` con SMTP operativo. Comprueba los correos de las cuentas existentes antes de activarlo. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | Servidor sin esquema ni puerto. Puerto de 1 a 65535. Usuario y contraseña deben ir juntos, o ambos vacíos si usas un relé autorizado sin autenticación. Usa comillas simples en el archivo si el secreto contiene el signo de dólar. |
| `SMTP_FROM`, `SMTP_TLS` | Dirección autorizada del remitente y TLS directo. Normalmente se usa `true` con 465 y `false` con 587 para STARTTLS según el proveedor. |
| `PB_ENCRYPTION_KEY` | Genera 32 caracteres con `openssl rand -hex 16`. Es obligatoria en Compose. Protege la configuración de PocketBase. Las fotos y la base de datos requieren protección del disco y las copias. |
| `RAICES_BIND_IP` | Dirección de escucha en el host. Si falta o está vacía, Compose usa `127.0.0.1`. |
| `RAICES_PORT`, `RAICES_VOLUME` | Puerto del host y volumen persistente. Valores iniciales 8192 y `raices_data`. |
| `TRUST_CLOUDFLARE` | Activa la IP real para el límite de intentos solo si todo el tráfico pasa exclusivamente por Cloudflare Tunnel. |
| `BACKUP_KEEP` | Entero positivo de copias automáticas locales. Por defecto se conservan 14. |

### Correo

Configura las seis opciones SMTP, la URL pública y `REQUIRE_VERIFICATION=true`. Registra una cuenta de prueba, abre el enlace de verificación y solicita un cambio desde **¿Has olvidado tu contraseña?**. Comprueba que llega al dominio correcto y que la contraseña anterior deja de funcionar. Los mensajes se generan en castellano. **Reenviar verificación** solicita el correo incluso si intentaste entrar con tu nombre de usuario. Para operar sin SMTP hace falta desactivar expresamente la verificación y dejar los datos del remitente vacíos. En ese caso no cuentes con el restablecimiento por correo.

## Ubuntu Desktop y HTTPS

### Preparación en Ubuntu

1. Instala [Docker Engine y el complemento Compose para Ubuntu](https://docs.docker.com/engine/install/ubuntu/). Usa Engine 28 o posterior por el [aislamiento de los puertos publicados en localhost](https://docs.docker.com/engine/network/port-publishing/). Activa el arranque de Docker y evita que el PC se suspenda mientras quieras tener el servicio disponible. La construcción requiere acceso a la imagen oficial de Node 24 Alpine, npm y la descarga de PocketBase desde GitHub.
2. Entra en la raíz de tu copia de Git. Para una instalación nueva, clona primero el repositorio con `git clone https://github.com/GuacamoleGH/Family-Tree-Generator.git`.

```sh
docker version
docker compose version
docker compose ls
docker volume ls
ss -ltn 'sport = :8192'
```

3. En una instalación nueva, comprueba que el puerto 8192, el proyecto `raices` y el volumen `raices_data` están libres. Si el volumen ya existe, verifica de qué aplicación procede antes de reutilizarlo. Puedes cambiar `RAICES_VOLUME` y `RAICES_PORT` en caso de conflicto. Ajusta también el destino del proxy si cambias el puerto. No sustituyas un archivo de configuración existente.

```sh
umask 077
cp -n .env.example .env
chmod 600 .env
nano .env
```

4. Guarda una clave propia de 32 caracteres alfanuméricos en `PB_ENCRYPTION_KEY`. Puedes crearla con `openssl rand -hex 16` en una terminal privada. Completa SMTP y conserva `REQUIRE_VERIFICATION=true`. Para crear la primera cuenta, cambia temporalmente a `REGISTRATION=true` **solo cuando el acceso esté restringido a las personas invitadas**. La dirección prevista es `https://raices.guacamolegh.es`.
5. Valida Compose y construye la imagen. La comprobación previa usa el usuario del contenedor y comprueba la configuración y el volumen sin iniciar PocketBase. Si falla, corrige el error antes de continuar.

```sh
docker compose config --quiet
docker compose build --pull raices
docker compose run --rm --no-deps raices node scripts/production.mjs --check
```

6. Arranca el servicio y comprueba el estado.

```sh
docker compose up -d --wait --wait-timeout 120 raices
docker compose ps
docker compose port raices 8090
curl --fail http://127.0.0.1:8192/api/health
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8192/
curl --fail -H 'X-Forwarded-Proto: https' http://127.0.0.1:8192/api/raices/config
```

La publicación prevista es `127.0.0.1:8192:8090`. El comando de consulta del puerto debe mostrar `127.0.0.1:8192`. Se espera salud 200, acceso directo a la raíz 403 y configuración 200 con la cabecera del proxy. El último comando solo simula la cabecera. La terminación TLS real corresponde al túnel o proxy. El contenedor usa el UID y GID 1000, el sistema de archivos raíz de solo lectura y un volumen persistente para PocketBase. Un volumen reutilizado debe ser escribible por ese usuario. Evita dar permisos globales al directorio.

7. Configura solo el nuevo subdominio. Verifica desde otra red que el certificado es válido y HTTP redirige a HTTPS. Crea y verifica las cuentas iniciales, vuelve a `REGISTRATION=false` y aplica el cambio con `docker compose up -d --force-recreate --wait raices`. Comprueba en una ventana privada que ya no hay registro y que las cuentas existentes siguen entrando. Comprueba el guardado de una ficha con foto después de reiniciar el servicio. No abras el puerto 8090 ni el 8192 en el router.

La migración inicial utiliza una contraseña aleatoria interna de PocketBase para evitar el instalador web en una base nueva. La administración web y el acceso de superusuarios están bloqueados en producción. El reinicio `unless-stopped` actúa si el proceso termina. Un estado `unhealthy` requiere diagnóstico y por sí solo no reinicia el contenedor.

### Proxy en otro equipo

Si el proxy necesita acceder por la red privada, configura `RAICES_BIND_IP` en el archivo local `.env` con la IP privada del servidor. Mantén `compose.yaml` sin cambios para que Git pueda actualizarlo. Limita el acceso al puerto al proxy de confianza y evita publicar en todas las interfaces. Usa la IP elegida en las comprobaciones anteriores y en el destino del proxy. Elimina configuraciones duplicadas de puertos antes de cambiar de método.

### Cloudflare Tunnel recomendado

Para la instalación más sencilla, ejecuta `cloudflared` como servicio en Ubuntu. En [Cloudflare One](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/routing-to-tunnel/) abre el túnel existente y añade una ruta de aplicación publicada para el nuevo subdominio. Conserva las demás rutas. Si `cloudflared` se ejecuta en el host, selecciona HTTP y `127.0.0.1:8192`. Si está en otro contenedor, conecta ambos servicios a una red Docker compartida mediante un archivo Compose adicional y usa `http://raices:8090`. La dirección de bucle local de otro contenedor apunta a ese mismo contenedor.

Fuerza HTTPS con una regla limitada al nuevo subdominio, evita la caché en `/api/*` y activa `TRUST_CLOUDFLARE=true` solo tras comprobar el aislamiento del origen. Verifica desde una ventana privada que solo aparece el acceso. No hace falta abrir puertos entrantes en el router.

### Alternativa con Caddy

[Caddy](https://caddyserver.com/docs/automatic-https) gestiona certificados automáticamente. Si ya hay un Caddy en el host con los puertos públicos disponibles, añade un bloque exclusivo al archivo existente y valida la configuración antes de recargarla. Conserva `TRUST_CLOUDFLARE=false`. En este modo el límite puede ser compartido entre los clientes del proxy.

```caddy
raices.guacamolegh.es {
    reverse_proxy 127.0.0.1:8192
}
```

## Copias, rotación y restauración

PocketBase toma una [instantánea ZIP](https://pocketbase.io/docs/going-to-production/) diaria a las 03:00 del contenedor (UTC) con base y archivos. Las copias anteriores quedan fuera del ZIP. Revisa periódicamente la fecha, el espacio y la rotación. Si eliminas una cuenta, sus datos pueden seguir presentes en las copias antiguas hasta que caduquen.

Para guardar otra copia en un medio externo cifrado, desde la raíz del proyecto monta ese medio en una ubicación accesible y usa una carpeta privada en él. Sustituye `destino-cifrado` por la ruta relativa al medio ya montado. Los comandos siguientes copian todos los ZIP locales sin borrar los anteriores.

```sh
umask 077
mkdir -p backups
docker compose cp raices:/app/pb_data/backups/. ./backups/
ls -lh backups
rsync -a --ignore-existing backups/ destino-cifrado/
```

Desconecta el medio y guárdalo fuera del PC. Conserva también la clave y la configuración por separado en un gestor de secretos. Trata toda copia como información privada, incluso si solo contiene cuentas de prueba.

### Restaurar sin sobrescribir el árbol actual

1. Selecciona un ZIP fiable de **PocketBase**, no el ZIP descargado desde una ficha de usuario. Recupera la misma versión de la aplicación y la misma clave. El proceso de extracción necesita RAM suficiente para el ZIP descomprimido.
2. Copia el ZIP a `backups/restore.zip`. Detén únicamente Raíces con `docker compose stop raices`. Anota el nombre de volumen actual y cambia `RAICES_VOLUME` en `.env` por un nombre nuevo y vacío, por ejemplo `raices_recuperado_01`.
3. Ejecuta desde la raíz del proyecto. El archivo debe ser legible por el usuario del contenedor, UID 1000.

```sh
docker compose run --rm --no-deps -v ./backups:/app/backups:ro raices node scripts/restore.mjs
docker compose up -d --force-recreate raices
docker compose ps
```

4. Comprueba el inicio de sesión, varias relaciones y una foto. Para volver atrás, detén Raíces, restaura el valor previo de `RAICES_VOLUME` y vuelve a crear el servicio. Conserva el volumen original hasta verificar el resultado. No uses `docker compose down -v`.

La prueba `node scripts/backup-test.mjs` crea una copia nativa con una cuenta ficticia, elimina los datos y restaura el ZIP en otro directorio. Verifica el acceso y compara la foto byte a byte. El restaurador rechaza un directorio con contenido, comprueba las rutas antes de extraer y ejecuta `PRAGMA quick_check` en la base recuperada. La presencia de `.restoring` indica una restauración interrumpida o fallida y bloquea el arranque. Usa otro volumen vacío y comprueba la copia. No borres el marcador para forzar el arranque.

## Actualización

Para la instalación existente en Ubuntu, entra en la carpeta de `compose.yaml`. Conserva el mismo `.env`, la clave de cifrado y el volumen. Comprueba que tienes espacio para otra copia completa de los datos. Mantén también una copia externa cifrada. Desde la rama `main` ejecuta lo siguiente.

```bash
git pull --ff-only origin main && bash scripts/actualizar.sh
```

El script construye la imagen mientras la web sigue activa. Después detiene Raíces brevemente para copiar los datos a una carpeta privada en `backups/`. Si la copia falla intenta arrancar el contenedor anterior. Esta carpeta contiene una copia directa de los datos y las fotos. El restaurador de ZIP se usa solo para las instantáneas de PocketBase.

Después de arrancar la imagen nueva, el script carga GeoNames y comprueba el índice. Compara el archivo JavaScript de la portada pública con el del contenedor. Si la actualización falla, revisa el último paso y `docker compose logs --tail 60 raices`. Si solo falla la comprobación pública, revisa el túnel y la caché y repite la verificación sin detener la aplicación.

```bash
bash scripts/actualizar.sh --check
```

Entra con tu cuenta y escribe «Mál» y «guaro» en Lugar de nacimiento. Comprueba que se sugieren Málaga y Guaro. Una petición anónima devuelve 401. Con sesión, una búsqueda sin coincidencias devuelve una lista vacía y un índice ausente o ilegible devuelve 503.

## Tecnologías y licencias

- React, React DOM, Vite, Vitest, PocketBase y su SDK, fflate y jsPDF usan MIT.
- D3 Selection, D3 Zoom y Lucide React usan ISC. La tipografía Inter usa SIL OFL 1.1.
- TypeScript y Playwright usan Apache 2.0. SQLite es de dominio público.
- El motor de distribución y el cálculo de parentescos son propios. No se incluye código de Gramps Web ni de family-chart.
- Las especificaciones de referencia son [GEDCOM 5.5.1](https://gedcom.io/specifications/ged551.pdf) y [GEDCOM 7](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html).

## Lugares y sesiones

Con el servicio actualizado y en marcha, ejecuta el mismo comando para la primera carga y para cada actualización.

```sh
docker compose exec -T raices node scripts/geonames.mjs
```

Añade `--check` para comprobar los 256 archivos, la presencia de datos internacionales y las entradas de Málaga y Guaro sin descargar nada. Usa `--offline` para reconstruir con los cuatro volcados locales. Si falla la validación del índice nuevo, se mantiene el anterior.

El índice en el volumen independiente `places` combina España, cities500 y los nombres administrativos de primer y segundo nivel de [GeoNames](https://download.geonames.org/export/dump/readme.txt), bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Raíces adapta los nombres al español, normaliza las búsquedas y prioriza España. El script cambia de índice al terminar de construirlo. Mientras escribes solo se consulta el propio servidor. Si falta el índice puedes seguir escribiendo texto libre.

En instalaciones anteriores a la tabla de sesiones, la primera actualización requiere volver a entrar una vez. El servidor permite 15 minutos desde la última renovación. Cada pestaña la renueva cada minuto y al ocultarse o cerrarse si el navegador lo permite. Si el dispositivo suspende todas las pestañas o pierde la conexión durante ese tiempo, pide iniciar sesión de nuevo.
