# Raíces

Árbol genealógico privado con React, TypeScript, Vite y PocketBase 0.40.6. Interfaz en castellano.

![Árbol con tres generaciones ficticias](docs/tree.png)

<details>
<summary>Acceso y vista móvil con datos ficticios</summary>

![Acceso](docs/login.png)

<img src="docs/mobile.png" width="300" alt="Vista móvil en modo claro">

</details>

## Desarrollo

Con Node 24, ejecuta `npm ci`, `npm run setup` y `npm run dev`. Abre http://127.0.0.1:5173. Copia `.env.example` a `.env` para cambiar las opciones. Reinicia después de modificarlas. El servidor local permite registros sin verificación para probar sin SMTP.

## Verificación

Ejecuta `node scripts/check.mjs` para probar permisos con cuentas ficticias. Para la interfaz usa `npm run build` y `npm run e2e` con Chrome instalado. Las pruebas usan bases temporales en `.tmp`. La comprobación completa se lanza con `npm run verify`. Incluye verificación de correo y cambio de contraseña con SMTP local, recuperación de una copia, permisos, pruebas unitarias y navegación en Chrome con un árbol ficticio de 1.000 personas. No ejecuta Docker ni se conecta a Google.

El instalador descarga PocketBase para Windows x64, Linux x64/ARM64 o macOS x64/ARM64 y verifica el SHA-256. Para parar el servidor local pulsa Ctrl+C. El desarrollo usa `pb_data` y los puertos 5173 y 8090. Usa el puerto 5173 en el navegador. El despliegue de Compose tiene un volumen independiente.

## Acceso con correo o usuario

El correo sigue siendo necesario para registrar la cuenta, verificarla y recuperar la contraseña. Puedes elegir un nombre de usuario al registrarte o añadirlo y cambiarlo en **Mi cuenta**. Admite de 3 a 30 caracteres, con letras del alfabeto español, números, puntos, guiones y guiones bajos. Debe empezar por letra o número y es único sin distinguir mayúsculas. Para entrar, escribe el nombre o tu correo y la misma contraseña.

Las cuentas anteriores conservan el acceso por correo. Las de Google pueden seguir usando Google. Para entrar con un nombre de usuario también necesitan una contraseña, que se puede establecer desde **¿Has olvidado tu contraseña?** si el correo está configurado.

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

## Configuración

Crea `.env` a partir de `.env.example`. Los ajustes de ejemplo sirven para desarrollo. Sustituye el dominio y configura correo, cifrado y verificación antes de publicar. Mantén el archivo fuera de Git y limita el acceso a tu usuario.

| Variable | Uso |
| --- | --- |
| `APP_URL` | Origen de la web. En producción usa HTTPS sin barra al final, por ejemplo `https://arbol.example.com`. |
| `REGISTRATION` | `true` permite nuevas altas. Pon `false` después de crear las cuentas deseadas. También impide altas mediante Google. |
| `REQUIRE_VERIFICATION` | En producción usa `true` con SMTP operativo. Comprueba los correos de las cuentas existentes antes de activarlo. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Ambas vacías desactivan Google. Se utilizan en el servidor. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | Datos del servidor de correo. Usa comillas simples en el archivo si el secreto contiene el signo de dólar. |
| `SMTP_FROM`, `SMTP_TLS` | Dirección autorizada del remitente y TLS directo. Normalmente se usa `true` con 465 y `false` con 587 para STARTTLS según el proveedor. |
| `PB_ENCRYPTION_KEY` | Genera 32 caracteres con `openssl rand -hex 16`. Es obligatoria en Compose. Protege la configuración de PocketBase. Las fotos y la base de datos requieren protección del disco y las copias. |
| `RAICES_PORT`, `RAICES_VOLUME` | Puerto de bucle local del host y volumen persistente. Valores iniciales 8192 y `raices_data`. |
| `TRUST_CLOUDFLARE` | Activa la IP real para el límite de intentos solo si todo el tráfico pasa exclusivamente por Cloudflare Tunnel. |
| `BACKUP_KEEP` | Número de copias automáticas locales. Por defecto se conservan 14. |

### Acceso con Google

1. En [Google Cloud Console](https://console.cloud.google.com/) selecciona o crea un proyecto.
2. En **Google Auth Platform** configura la marca, el correo de asistencia y la audiencia. Añade usuarios de prueba si la aplicación está en pruebas.
3. En **Clientes**, crea un cliente OAuth del tipo **Aplicación web**. Usa los permisos básicos de identidad, perfil y correo.
4. Registra el origen autorizado de JavaScript, por ejemplo `https://arbol.example.com`. Para desarrollo añade `http://127.0.0.1:5173`.
5. Añade como URI de redirección exacta `https://arbol.example.com/api/oauth2-redirect`, sustituyendo el dominio. Para desarrollo añade `http://127.0.0.1:5173/api/oauth2-redirect`. Vite reenvía la petición a PocketBase.
6. Guarda los dos valores del cliente en `.env`. Reinicia el servidor o ejecuta `docker compose up -d --force-recreate raices`. Abre la web y pulsa **Continuar con Google**. Si usas un proxy, deja pasar la conexión en tiempo real de PocketBase.
7. Comprueba el acceso de prueba y publica la pantalla de consentimiento para la audiencia elegida cuando corresponda.

Consulta las guías de [Google OAuth](https://developers.google.com/identity/protocols/oauth2/web-server) y [PocketBase](https://pocketbase.io/docs/authentication/).

### Correo

Configura las seis opciones SMTP, la URL pública y `REQUIRE_VERIFICATION=true`. Registra una cuenta de prueba, abre el enlace de verificación y solicita un cambio desde **¿Has olvidado tu contraseña?**. Comprueba que llega al dominio correcto y que la contraseña anterior deja de funcionar. Los mensajes se generan en castellano. El botón de reenvío usa el correo introducido en la pantalla de acceso.

## Ubuntu Desktop y HTTPS

1. Instala Git, [Docker Engine y el complemento Compose para Ubuntu](https://docs.docker.com/engine/install/ubuntu/). Comprueba `docker compose version`. Asegúrate de que Docker arranque con el equipo y evita la suspensión automática si debe permanecer accesible.
2. Prepara el proyecto desde una carpeta de tu elección.

```sh
git clone https://github.com/GuacamoleGH/Family-Tree-Generator.git
cd Family-Tree-Generator
cp .env.example .env
chmod 600 .env
openssl rand -hex 16
```

3. Guarda la clave generada en `PB_ENCRYPTION_KEY`, configura el resto de opciones y comprueba que el puerto elegido está libre. La contraseña inicial de administración se genera aleatoriamente y se descarta. La interfaz administrativa y la autenticación de superusuarios están bloqueadas en producción.
4. Construye y comprueba el servicio.

```sh
docker compose config --quiet
docker compose up -d --build
docker compose ps
curl --fail http://127.0.0.1:8192/api/health
```

5. Publica solo el nuevo subdominio. El puerto está ligado al bucle local y el contenedor se reinicia salvo que se haya parado expresamente. El servidor exige que el proxy indique `X-Forwarded-Proto: https` salvo en la comprobación de salud. No expongas directamente el contenedor.

### Cloudflare Tunnel recomendado

En [Cloudflare One](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/routing-to-tunnel/) abre el túnel existente y añade una ruta de aplicación publicada para el nuevo subdominio. Conserva las demás rutas. Si `cloudflared` se ejecuta en el host, selecciona HTTP y `127.0.0.1:8192`. Si está en otro contenedor, conecta ambos servicios a una red Docker compartida mediante un archivo Compose adicional y usa `http://raices:8090`. La dirección de bucle local de otro contenedor apunta a ese mismo contenedor.

Fuerza HTTPS con una regla limitada al nuevo subdominio, evita la caché en `/api/*` y activa `TRUST_CLOUDFLARE=true` solo tras comprobar el aislamiento del origen. Verifica desde una ventana privada que solo aparece el acceso. No hace falta abrir puertos entrantes en el router.

### Alternativa con Caddy

[Caddy](https://caddyserver.com/docs/automatic-https) gestiona certificados automáticamente. Si ya hay un Caddy en el host con los puertos públicos disponibles, añade un bloque exclusivo al archivo existente y valida la configuración antes de recargarla. Conserva `TRUST_CLOUDFLARE=false`. En este modo el límite puede ser compartido entre los clientes del proxy.

```caddy
arbol.example.com {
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

La prueba `node scripts/backup-test.mjs` crea una copia nativa con una cuenta ficticia, elimina los datos y restaura el ZIP en otro directorio. Verifica el acceso y compara la foto byte a byte. El restaurador rechaza un directorio con contenido.

## Actualización

Antes de actualizar, comprueba y guarda fuera del equipo una copia reciente. Consulta las migraciones y las notas de versión de PocketBase. Después ejecuta `git pull --ff-only`, `docker compose up -d --build` y `docker compose ps`. Comprueba los registros con `docker compose logs --tail 60 raices`. Para volver a una versión incompatible utiliza su copia y un volumen nuevo.

## Tecnologías y licencias

- React, React DOM, Vite, Vitest, PocketBase y su SDK, fflate y jsPDF usan MIT.
- D3 Selection, D3 Zoom y Lucide React usan ISC. La tipografía Inter usa SIL OFL 1.1.
- TypeScript y Playwright usan Apache 2.0. SQLite es de dominio público.
- El motor de distribución y el cálculo de parentescos son propios. No se incluye código de Gramps Web ni de family-chart.
- Las especificaciones de referencia son [GEDCOM 5.5.1](https://gedcom.io/specifications/ged551.pdf) y [GEDCOM 7](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html).
