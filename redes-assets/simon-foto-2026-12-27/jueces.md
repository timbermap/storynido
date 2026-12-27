# Simón desde una foto simulada · 27 dic 2026

Pedido de Sebas: mostrar el producto entero en redes, foto → personaje → libro. **Simón no existe: la foto es simulada (generada con IA) y hay que aclararlo en el post.**

## Cómo se hizo
1. `01_foto.jpg`: foto simulada tipo celular (`scripts/generate-foto-simulada.ts`, US$0,07).
2. Flujo real del examen de pedidos con la foto como entrada (`eval-pedidos.ts --only fam-estribillo-4 --pages 10 --photo …`): la IA lee la ficha de la foto (`describeCharacter`, como al subirla), la lámina se dibuja con la foto (`02_personaje.jpg`), y la tapa y las 10 páginas, con la lámina. Historia aventura-espacial, estilo cuento-clásico, 4 años, AR, dinosaurios. Revisión y redibujo automático como el worker, y la mesa de jueces. US$1,78.
3. Arreglo a mano de lo grave (US$0,21), cada página redibujada desde su propio dibujo, con la lámina y la página 2 de referencia:
   - Página 1: tenía la remera verde de la foto aunque el texto dice pijama → ahora el pijama de estrellas, guardando las calcomanías en el bolsillo.
   - Página 3: había dos Simón (uno en el cohete y otro sobre los anillos) → uno solo.
   - Página 8 (sin texto): remera verde y choque de manos con Tito → pijama y festejan sin tocarse.

   - Página 5 (después de publicar, Sebas: «mirá el cuerpo»): el cuerpo de Simón no encajaba (torso retorcido, brazo saliendo del pecho, zapatos marrones) → acostado boca abajo al borde del cráter, un brazo hacia la pelota, pantuflas azules, cara de concentración.

Total: US$2,13 (tope US$3).

## Mesa de jueces (antes de los arreglos)
Mesa 2/5, «lo compraría» no (comprador 2, regalo 2, muestra gratis 4, compartir 2, continuidad 2, el chico 4).
- Le gustó: la tapa («hermosa, captura muy bien a Simón») y Tito en la página 4.
- Pedía devolución por: el Simón duplicado de la página 3, la ropa que cambia (pijama/ropa de día) y el pijama de la página 1 que no se veía. **Las tres cosas están arregladas en estas imágenes**, pero la mesa no se volvió a correr.

## Lo que sigue sin arreglar (mirar antes de publicar)
- **Página 10, texto:** pasa a segunda persona («Mamá te sonríe… Mirá tu Brachiosaurus… sentí esa hermosa calidez»). El resto del libro está en tercera persona. Conviene no usar esa página o cortarla antes.
- En la tapa y la lámina tiene la ropa de la foto (remera verde) y en el viaje el pijama: el cuento lo pone en pijama (es de ir a dormir).
- Páginas 5 y 6: Simón descalzo en el planeta (menor).
- La tapa sale sin título: el producto lo compone encima.

## Fuente del texto (27 dic, Sebas: «y los fonts?»)
Las páginas publicadas salieron con **Arial**: `compose-page.ts` pide «Quicksand, Arial» pero la Mac no tiene Quicksand instalada y el armado cae en Arial. El libro real de 0 a 6 años usa **Quicksand Bold** (DECISIONS 359, embebida en el PDF). Las páginas 04 a 13 de esta carpeta ya están en Quicksand Bold (34 px, mismo lugar y color), renderizadas con Chromium y la fuente de @fontsource. Comparación: `comparacion-fuente-arial-vs-quicksand.jpg` (izquierda Arial, derecha Quicksand).
Pendiente: que `compose-page.ts` dibuje con la fuente real en cualquier máquina (hoy el examen y la mesa de jueces también ven Arial).
