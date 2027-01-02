# Raíces

Raíces es una aplicación web en español para crear y explorar tu árbol genealógico. Cada cuenta tiene su propio árbol privado, con fotos, fechas, lugares y notas familiares.

![Tres generaciones de una familia ficticia. Un halo verde identifica a Inés.](docs/tree.png)

## Cómo se lee el árbol

La ficha que marcas como **Yo** sirve de referencia para calcular los parentescos. En este ejemplo, Inés puede ver que Claudia es su madre y Sofía es su prima hermana. Al seleccionar a Claudia, las líneas azules conectan su ficha con sus padres y sus hijos.

El borde rosa identifica a las mujeres, el azul a los hombres y el gris a las personas cuyo sexo no se ha indicado. La línea neutra une a las parejas. Si están separadas o divorciadas, la línea es discontinua.

Puedes buscar por nombre o apellidos y acercarte con dos dedos. Las flechas de arriba pliegan los antepasados, las laterales controlan los hermanos y las de abajo muestran u ocultan los descendientes. Al plegar una rama, la tarjeta pulsada se queda en su sitio y el resto del árbol se ajusta al espacio disponible.

## Las fichas familiares

Basta un nombre para empezar. Toca **+** en una tarjeta para añadir familiares o vincular a alguien que ya esté en el árbol. En móvil, toca la tarjeta para seleccionarla y vuelve a tocarla para abrir la ficha. En **Relaciones directas**, pulsa el nombre para ir a otra ficha o los tres puntos para corregir un vínculo. Raíces sugiere apellidos y lugares editables y admite fechas aproximadas como «hacia 1890». Si eliminas una ficha por error, puedes recuperarla desde la papelera junto con sus vínculos.

<p align="center">
  <img src="docs/mobile.png" width="31%" alt="Árbol en el móvil con el tema claro">
  <img src="docs/search.png" width="31%" alt="Búsqueda de Sofía por su nombre sin tilde">
  <img src="docs/person.png" width="31%" alt="Ficha de Inés con sus progenitores y las opciones para añadir familiares">
</p>

En el menú de usuario, **Ajustes** permite elegir fondo y formato de fecha. Si has borrado la última persona, abre **Papelera** desde ese mismo menú.

## Importación y exportación

Si ya tienes un árbol en otro programa, puedes importar un archivo **GEDCOM 5.5.1 o 7** y revisar los apellidos y posibles duplicados antes de confirmar. También puedes exportar el árbol como GEDCOM, guardar una copia con fotos en ZIP o descargar el gráfico en PNG o PDF.

<details>
<summary>Acceso con correo o nombre de usuario</summary>

Al crear una cuenta con contraseña eliges un nombre de usuario y facilitas un correo. Puedes usar cualquiera de los dos para entrar.

![Pantalla de inicio de sesión de Raíces](docs/login.png)

</details>

[Instalación, copias y carga de lugares](BUILD.md). Las sugerencias de lugares usan datos adaptados de [GeoNames](https://www.geonames.org/) bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

*Todas las capturas muestran datos ficticios.*
