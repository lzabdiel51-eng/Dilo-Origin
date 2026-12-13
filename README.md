# Dilo

Prototipo móvil sin fines de lucro para iPhone, iPad y Android. Usa pictogramas de ARASAAC como apoyo de comunicación y una voz local del dispositivo para decir palabras y frases.

## Ejecutar

Con Node.js en una versión compatible con Expo SDK 58 (por ejemplo, Node.js 22.13 o 24.3 en adelante dentro de su versión mayor):

```bash
npm ci
npx expo run:ios
# Con Android Studio y un emulador o dispositivo Android disponible:
npx expo run:android
```

La compilación nativa incluye el módulo que genera y guarda los archivos de voz. Expo Go sirve para revisar la interfaz y usa su síntesis de voz para la vista previa. La interfaz se adapta al ancho disponible, tanto en vertical como en horizontal, según la configuración de rotación del dispositivo.

## Usar el tablero

- **Comunicar**, **Comida y bebida**, **Rutinas** y **Cómo me siento** vienen con seis pictogramas cada una. Elige una categoría y toca una tarjeta para oírla. **Repetir** vuelve a decir la última palabra.
- Activa **Frases** al final de la barra para añadir hasta diez pictogramas. Desliza la tira horizontal cuando una parte de la frase quede fuera de vista. Toca un pictograma de la tira para seleccionarlo y usa **Oír**, **Quitar** o **Decir frase**. Este último reproduce las palabras de izquierda a derecha.
- Los resultados aparecen mientras escribes en **Buscar pictogramas**. Puedes escribir una letra o un fragmento del nombre, como «nzan» para «manzana». Toca **Añadir** para editar la palabra y marcar una o más categorías antes de guardar. Usa **Editar pictogramas** en una categoría para cambiar sus tarjetas o quitar una solamente de esa categoría. La palabra y la imagen se comparten entre las categorías marcadas. [Documentación de la API de ARASAAC](https://api.arasaac.org/api-docs/).
- En **Personalizar → Tamaño de pictogramas**, elige **Pequeño**, **Mediano** o **Grande**. El tamaño se guarda por perfil y ajusta las zonas táctiles y las imágenes del tablero y de la tira de frases.
- Las imágenes del tablero inicial vienen incluidas. Las imágenes añadidas, incluidas las de las categorías, se guardan dentro de Dilo. La compilación nativa genera el audio mediante la voz local del sistema y guarda cada archivo para volver a reproducirlo después de cerrar la app.
- Los nombres de las tarjetas guardadas se pueden buscar sin conexión. Dilo guarda el tablero localmente y funciona sin cuentas, anuncios ni analítica.

La interfaz parte del tema Calmo de la guía adjunta. Usa Crema Niebla, Tinta, Azul Bruma y Bruma Suave, con coral para **Decir frase** o **Repetir**, Nunito ExtraBold y Atkinson Hyperlegible. En las tarjetas de categoría, el nombre aparece debajo del pictograma.

## Perfiles y archivos de tablero

- Desde **Perfil**, crea hasta cinco perfiles en el dispositivo. Cada uno conserva sus idiomas, categorías y pictogramas. El perfil **Principal** recibe los ajustes y pictogramas de una instalación anterior.
- Usa **Agregar categoría**, junto a las carpetas del tablero, para crearla y elegir su pictograma. En **Personalizar → Categorías** puedes cambiar nombres e imágenes, ordenar y ocultar categorías. El tablero necesita al menos una categoría visible. Para eliminar una categoría, mueve o quita primero sus tarjetas.
- Usa **Personalizar → Exportar tablero** para compartir un archivo `.dilo` con los idiomas, las categorías, sus imágenes, las etiquetas y los PNG. Un tablero con tarjetas en varias categorías requiere esta versión de Dilo para importarse. El receptor genera el audio con sus propias voces locales. El archivo tiene un límite de 32 MB.
- En **Importar tablero**, elige un archivo `.dilo` y revisa sus categorías. Puedes cargarlo en un perfil nuevo si hay espacio o reemplazar el tablero de uno existente con confirmación. Si reemplazas un tablero, Dilo conserva el nombre del perfil que recibe el archivo.
- Los perfiles y el intercambio de archivos funcionan localmente. Para que las tarjetas importadas hablen sin conexión, el dispositivo debe tener instalada una voz compatible.

## Idiomas y voces

- En **Personalizar → Idioma** puedes habilitar inglés, francés y portugués. La primera instalación empieza en español. El idioma activo cambia las categorías, las palabras del tablero inicial, la pronunciación y el catálogo de ARASAAC. Los controles de Dilo están en español.
- **Hacer predeterminado** activa ese idioma y lo guarda como opción de arranque. **Usar ahora** cambia el idioma durante la sesión. Los pictogramas añadidos se guardan en el idioma de la búsqueda. Puedes volver a habilitar un idioma y recuperar las tarjetas que guardaste.
- **Probar voz** reproduce un saludo en el idioma elegido si el dispositivo dispone de una voz compatible. Dilo prefiere `es-MX`, `en-US`, `fr-FR` y `pt-BR` y puede usar otra variante del mismo idioma que indique el dispositivo. Los paquetes de voz se descargan desde los ajustes del sistema. Para usar la voz sin internet, instala una que admita síntesis local. [Ajustes de voz en iPhone](https://support.apple.com/es-lamr/guide/iphone/iph96b214f0/ios) · [Ajustes de voz en Android](https://support.google.com/accessibility/android/answer/6006983?hl=es).

## Catálogo sin conexión

- Al abrir Dilo por primera vez, puedes descargar el **Vocabulario esencial** (unos 20–30 MB), el **Catálogo completo** (unos 330 MB) o elegir **Ahora no**. Puedes hacerlo más adelante en **Personalizar → Catálogo sin conexión**.
- Selecciona los idiomas que quieres poder buscar. Todos los perfiles comparten el catálogo y las imágenes PNG de 500 px. El vínculo **Idiomas del tablero** abre la selección de idiomas del perfil.
- Durante la descarga puedes ver el avance, cerrar la ventana o pausar el proceso. Después de una pausa, un corte de conexión o el cierre de la app, **Continuar descarga** aprovecha las imágenes ya guardadas. Con el vocabulario esencial, la búsqueda muestra primero los resultados locales e incorpora los resultados en línea cuando hay conexión.
- En el editor de pictogramas compatibles puedes elegir el tono de piel y el color de pelo. Cada variante se obtiene de ARASAAC a 500 px la primera vez que la elijas. La tarjeta conserva la variante guardada para usarla o exportarla sin conexión. Si eliminas la descarga del catálogo, las tarjetas e imágenes de categoría que ya guardaste siguen disponibles.

## Atribución y licencia de los pictogramas

**Autor de los pictogramas** · Sergio Palao  
**Propiedad** · Gobierno de Aragón  
**Procedencia** · [ARASAAC](https://arasaac.org/)  
**Licencia** · [Creative Commons BY-NC-SA](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.es)

Los créditos aparecen junto al tablero, en el importador y en **Créditos y licencia**. Los PNG en `assets/pictograms/` proceden de ARASAAC y conservan la ilustración original. El tablero inicial (`src/board.ts` junto con sus PNG) se ofrece bajo la misma licencia CC BY-NC-SA. Cualquier tablero derivado que se distribuya debe conservar el reconocimiento y compartirse bajo esa licencia para uso no comercial. [Condiciones de uso de ARASAAC](https://arasaac.org/terms-of-use).

## Comprobar el prototipo

Ejecuta `npm run typecheck` para comprobar los tipos y `npx expo export --platform all` para verificar el empaquetado de iOS y Android. En el dispositivo, prueba tocar **hola**, buscar **pelota**, añadirla en **Rutinas**, reiniciar Dilo y comprobar que la tarjeta aparece incluso sin conexión. Desde **Personalizar** puedes cambiar la palabra y quitar la tarjeta. Abre los créditos desde la parte inferior del tablero.

Para probar los idiomas, habilita inglés, usa **Probar voz** y hazlo predeterminado. Busca **ball**, guarda un pictograma y cambia temporalmente a español. Al reiniciar la app, el tablero vuelve a inglés y conserva la tarjeta guardada.

Para comprobar la transferencia, guarda un pictograma en dos categorías. Cámbiale la palabra desde **Editar pictogramas** en una de ellas y comprueba el cambio en ambas. Exporta e importa el tablero en otro perfil. En modo avión, comprueba que la tarjeta aparezca en ambas categorías y que **Quitar de esta categoría** la conserve en la otra. Al reemplazar un tablero, verifica el nombre del perfil y los datos de los otros perfiles.

Para comprobar las frases, selecciona diez tarjetas, recorre la tira, quita una y reprodúcela desde el principio. Después de reproducir las palabras, vuelve a abrir Dilo en modo avión y repite la prueba. Gira un iPhone o iPad con el bloqueo de orientación desactivado y verifica que el tablero y la tira conservan la selección.

Para comprobar el catálogo, termina u omite la selección en la primera apertura y vuelve a abrirla desde **Personalizar**. Descarga el vocabulario esencial para dos idiomas, pausa y continúa. En modo avión, busca un pictograma que aún no esté en el tablero, agrégalo y úsalo también como imagen de categoría. Elimina luego el catálogo y comprueba que ambos usos se conservan.

## Sitio web

El sitio está en `web/` y no requiere una compilación. Para revisarlo localmente, ejecuta `python3 -m http.server 8080 --directory web` y abre <http://localhost:8080/>.

Para [Cloudflare Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/), selecciona la carpeta `web/` como raíz de publicación. Si usas integración Git, define `web` como directorio de salida y deja vacío el comando de compilación. Las rutas son `/`, `/aviso-de-privacidad/` y `/condiciones-de-uso/`. La sección de soporte está en `/#soporte`.

Antes de enviar la app a revisión, confirma la identidad y el domicilio del responsable, activa el contacto de soporte y privacidad, incorpora el procedimiento ARCO y aprueba los textos y su fecha de vigencia. Una vez publicado el sitio, enlaza el Aviso de Privacidad desde la app y registra la URL en App Store Connect y Play Console.

## Catálogo para todas las edades

El catálogo externo de ARASAAC utiliza una lista de identificadores revisada a partir de metadatos en español, inglés, francés y portugués, además de un control de categorías y alias en tiempo de ejecución. El filtro excluye contenido explícito, sustancias, apuestas y armas; no altera las fotos, palabras o tableros personalizados por el usuario. Los índices descargados antes del filtro deberán descargarse de nuevo; las imágenes ya guardadas se reutilizan. Los identificadores nuevos o actualizados después de la fecha de revisión no aparecen hasta actualizar la política. Esta revisión de metadatos no es una clasificación visual individual.

Para mantener la política, descarga las cuatro respuestas de `https://api.arasaac.org/v1/pictograms/all/{idioma}` como `arasaac-{idioma}.json`, ejecuta `python3 scripts/generate-catalog-policy.py RUTA`, revisa los cambios y corre `node scripts/test-catalog-policy.cjs RUTA`. Actualiza también `CATALOG_POLICY_VERSION` al cambiar la política para regenerar los índices.

## Desarrollo desde el repositorio (iOS y Android)

El repositorio público de Dilo incluye los proyectos nativos `ios/` y `android/`, junto con el módulo de voz. No incluye archivos de firma, dependencias instaladas, cachés, archivos XCArchive ni AAB.

Después de clonar, instala dependencias con `npm ci` usando una versión de Node admitida por `package.json`. Ejecuta `npm run typecheck`.

- iOS: en macOS instala Xcode y CocoaPods; ejecuta `cd ios && pod install && cd ..`; abre `ios/Dilo.xcworkspace`. Selecciona el equipo de firma autorizado de Dilo para distribuir. Conserva `com.caza.dilo` y aumenta el build para cada envío a TestFlight/App Store. No ejecutes `expo prebuild --clean` sobre cambios nativos sin una revisión previa.
- Android: configura ANDROID_HOME (en la Mac de desarrollo: `$HOME/Library/Android/sdk`) y un JDK compatible. Desde `android/`, usa `./gradlew :app:assembleDebug` para pruebas o `./gradlew :app:bundleRelease` para producir el AAB sin firma. Firma el AAB con la llave de carga registrada en Google Play mediante el procedimiento autorizado, sin publicar contraseñas ni llaves. Conserva `com.caza.dilo` y aumenta versionCode para cada envío.
- Para mantener versiones, sincroniza cambios en los proyectos nativos, `app.json` y dependencias. Etiqueta en Git cada versión aprobada y archiva los binarios y símbolos de depuración en el almacenamiento privado de distribución. Las claves no forman parte de Git.
- Las configuraciones de referencia al momento de esta migración son iOS 0.1.0 (build 6) y Android 0.1.0 (versionCode 5). No representan una nueva publicación.

Los archivos de proyecto, esquemas compartidos, Podfile.lock y Gradle wrapper deben mantenerse versionados. No guardes contraseñas de firma en Gradle, scripts o documentación.
