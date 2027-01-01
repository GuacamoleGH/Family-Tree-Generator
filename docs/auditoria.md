# Auditoría local de Raíces

**Resultado.** El código y la configuración están preparados para la prueba de despliegue en Ubuntu. La verificación local se realizó en Windows con Node 24.20.0, npm 11.19.0, PocketBase 0.40.6, Chrome y el ejecutable independiente de Compose 5.8.1. No se instaló un motor Docker, ni se contactó con el servidor o el dominio de producción.

## Hallazgos y correcciones

| Área | Hallazgo | Cambio y comprobación |
| --- | --- | --- |
| Construcción | El Dockerfile ya incluía los dos scripts. El contexto admitía más archivos de los necesarios y no había una prueba de ambos puntos de entrada en la etapa final. | Lista de archivos permitidos, compilación limpia con el lockfile y sin scripts de instalación de terceros. La imagen prueba el binario, el directorio de datos y la importación de los dos scripts durante la construcción. |
| Ejecución | La raíz del contenedor era escribible. El control de salud dependía de Compose. | Se fija el usuario 1000, se conserva el volumen, se limita la escritura al volumen y a temporales, se mantienen las capacidades eliminadas y se acotan los logs. La imagen y Compose declaran la comprobación de salud. |
| Variables | La plantilla de desarrollo abría altas, omitía la verificación y usaba HTTP. No se validaban parejas incompletas de credenciales, puertos y otros formatos. | Plantilla para `https://raices.guacamolegh.es`, altas cerradas, verificación obligatoria, validación antes del arranque y opción `--check`. El desarrollo puede usar un archivo local separado. |
| Errores y secretos | Una URL mal formada aparecía en la excepción. La inicialización pasaba una contraseña aleatoria por los argumentos del proceso. | Los errores de configuración indican solo los nombres de las opciones. PocketBase genera internamente la contraseña del registro administrativo inicial si no hay superusuarios. La prueba busca datos sensibles en las salidas capturadas. |
| Sesiones y fotos | Las reglas de propietario estaban presentes. Faltaba comprobar varias operaciones y se ignoraba un error al cargar la colección de cuentas. | La carga de la colección falla explícitamente. Se comprueban escritura anónima, uso de fotos ajenas, miniaturas, eliminación, tipos y tamaño. |
| Exportaciones | En el modo de producción el navegador bloqueaba los trabajadores de compresión de fflate. Se reprodujo con 170.000 caracteres en notas. | Se habilita `blob:` para trabajadores sin permitir scripts externos. Chrome descarga el ZIP y se verifica el contenido al abrirlo. |
| Restauración | Se comprobaban las rutas mientras se escribían los archivos. Una extracción interrumpida podía dejar un volumen aparentemente utilizable. | Se revisa el índice antes de extraer. Se comprueban espacio, memoria, formato y tablas de SQLite. Un marcador impide arrancar el volumen incompleto. La recuperación de cuenta, árbol y foto se comprobó tras borrar los originales de prueba. |

## Evidencias locales

- Se compararon el manifiesto, el lockfile v3 y las versiones instaladas. Las 19 dependencias directas coinciden. Las entradas resueltas del lockfile usan el registro npm y tienen integridad SHA-512. Incluye los paquetes nativos opcionales para Linux x64 y ARM64. Se ejecutó `npm ci` sin conexión desde caché en una carpeta aislada. El frontend compiló con el conjunto de entradas previsto para Docker.
- Se contrastaron 36 archivos necesarios y 16 exclusiones con los patrones de contexto. Es una simulación local. La interpretación definitiva corresponde a [Docker BuildKit](https://docs.docker.com/build/concepts/context/).
- Se comprobó el modelo normalizado de Compose con datos de prueba efímeros. Hay un único puerto TCP en `127.0.0.1:8192` hacia `8090`, proyecto y servicio `raices`, volumen `raices_data` en `/app/pb_data`. Se verificó también un puerto y volumen alternativos. La plantilla sin clave falla como se esperaba.
- `npm run verify` pasó la compilación, 9 pruebas unitarias, 5 escenarios de navegador y los ensayos de servidor. Entre ellos hay 48 entradas de configuración inválidas, SMTP local, recuperación de contraseña, aislamiento entre cuentas, límite de intentos, registro cerrado, 1.000 fichas, GEDCOM, exportación y restauración.
- Se ejecutó el lanzador de producción con el binario de Windows, una base nueva y una copia de los archivos finales. Se simularon cabeceras del proxy sobre bucle local. La raíz sin HTTPS fue rechazada y la salud siguió disponible. Se recuperó el árbol después de reiniciar con altas cerradas.
- Se verificó que Git ignora `.env`, sus variantes privadas, las bases y los ZIP. El paquete de entrega solo incluye la plantilla vacía de secretos.

## Riesgos y pruebas pendientes en Ubuntu

1. Ejecuta el [procedimiento de despliegue](../BUILD.md#ubuntu-desktop-y-https). Confirma que el puerto, el proyecto y el volumen están disponibles. El nombre explícito del volumen se comparte entre proyectos si se reutiliza. No conectes el servicio a un volumen de otra aplicación.
2. Construye en la arquitectura final. Queda por comprobar la descarga del binario Linux, su hash, el tamaño de la imagen, la escritura como UID 1000 en el volumen, el estado de salud y el reinicio real del contenedor. La etiqueta `node:24-alpine` admite actualizaciones. Para repetir exactamente una imagen ya validada conserva su digest.
3. Valida el proxy, el certificado y la redirección real HTTP a HTTPS. El origen confía en la cabecera enviada por el proxy. No compartas la red con contenedores no confiables. No actives la confianza en Cloudflare si hay otras rutas al origen.
4. Prueba Google y el envío real de correo con credenciales propias. La prueba local usó un buzón efímero y comprobó el registro del proveedor, sin efectuar una autorización real en Google. Con SMTP en 587 comprueba que el proveedor exija STARTTLS. Para TLS directo utiliza el puerto y modo indicados por el proveedor.
5. Comprueba la primera copia diaria y su rotación con el paso de los días. Se probó la creación manual y se verificó la configuración de programación y retención. Las copias incluyen las cuentas y las fotos. Guárdalas cifradas y protege la clave por separado. [El cifrado de configuración de PocketBase](https://pocketbase.io/docs/going-to-production/) no cifra todo el volumen.
6. La revisión de dependencias fue local. No se envió el inventario a una base externa de avisos de seguridad. Antes de publicar revisa los avisos vigentes para las dependencias, PocketBase y la imagen Linux. Las advertencias de Vite sobre la directiva `use client` de Lucide no impidieron compilar ni ejecutar la aplicación.
