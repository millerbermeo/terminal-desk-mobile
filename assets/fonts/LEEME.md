# Fuentes propias

- `JetBrainsMonoNL-Regular.ttf`: JetBrains Mono Regular (de `@expo-google-fonts/jetbrains-mono`) sin la función OpenType
  `calt`, que es donde están sus ligaduras, y con la familia renombrada a «JetBrains Mono NL». La usa la terminal para que
  `=>`, `!=` o `->` se vean como se escribieron (xterm en el escritorio tampoco dibuja ligaduras). Hace falta un archivo aparte
  porque en Fabric `fontVariant: ['no-contextual']` no llega a Android.

  Licencia: SIL Open Font License 1.1 (© 2020 The JetBrains Mono Project Authors, https://github.com/JetBrains/JetBrainsMono),
  sin nombres de fuente reservados.

  Para regenerarla (con `pip install fonttools`): abrir el TTF original, quitar de cada `LangSys` del GSUB los índices de las
  features `calt`, `liga`, `dlig` y `clig`, cambiar «JetBrains Mono» por «JetBrains Mono NL» en los nombres 1, 3, 4, 6, 16 y 18
  de la tabla `name`, y guardar.
