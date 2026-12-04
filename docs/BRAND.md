# StoryNido · Marca y sistema visual

Resumen operativo de la **marca v4 «editorial cálido»** (2026-12-02, DECISIONS 374) y de cómo está implementada. Evoluciona la v3 ("cálida, luminosa y editorial", 2026-10-29): mismo posicionamiento, voz y crema/azul, con títulos en Fraunces, botón terracota y sin fondos pastel. La v3 reemplazó a la v2 (lavanda editorial, 2026-10-26).

## Posicionamiento

- Vendemos un **regalo afectivo** donde el niño se reconoce como héroe, no "un generador de cuentos con IA".
- La marca le habla **al adulto** (padres, abuelos, padrinos); la ilustración le habla al niño.
- Promesa: un cuento bonito y personal, con **vista previa gratis** antes de pagar.

## Voz

- Cálida, cercana, imaginativa, clara y segura. Adulto accesible, no tono de jardín.
- **Español neutro con "tú"** (México, EE. UU. hispano, Latinoamérica). **Voseo para Argentina y Uruguay** (`messages/es-voseo.json`, DECISIONS 250).
- Lema: **"Historias que inspiran, enseñan y quedan para siempre."** (va en letra manuscrita, Caveat).
- Hero de la home: "Tu hijo, protagonista de una historia única." y el botón "Elegir para quién es", que baja a las tres entradas por público.
- CTA principal: **"Empezar gratis"**, el mismo en el menú, el hero, el botón fijo del celular y el cierre (DECISIONS 250).
- Checkout: "Elige cómo quieres recibir su historia".

## Reglas de honestidad (no negociables)

- Nada de testimonios, cifras ("miles de familias") ni reseñas inventadas: solo reales y verificables.
- No prometer envíos, plazos ni calidad que no estén medidos ("envío a todo el mundo" no: solo los países activos).
- Las maquetas de branding (portadas "Emilia", "Mateo", etc.) son conceptuales: **no se publican como libros reales**. Los ejemplos del sitio salen del pipeline real (fase 07).
- Las imágenes de formatos y ejemplos usan el elenco inventado (Tomás y compañía), **nunca un libro hecho con la foto de un niño real** (DECISIONS 253).
- En el flujo de compra se muestra solo lo que se puede comprar: nada de «Muy pronto»; lo que viene se anuncia en la home.
- No posicionar la IA como protagonista del copy ("La IA crea su historia" no; "Elige una aventura" sí).

## Producto: aventura + enseñanza

Cada cuento combina una **aventura** (escenario) con una **enseñanza** (el mensaje): compartir, valentía, llega un hermanito, dormir solo… o un mensaje propio del adulto. Comunicarlo como "Un cuento para cada momento". El mensaje se transmite con lo que el héroe vive, **nunca con sermones ni moralejas explícitas**.

## Paleta (tokens en `apps/web/src/app/globals.css`)

El color lo ponen las ilustraciones de los libros; la interfaz es papel, tinta y un solo acento.

| Token                                 | Hex                   | Uso                                                                     |
| ------------------------------------- | --------------------- | ----------------------------------------------------------------------- |
| `--background`                        | `#F8F3EA`             | Papel de fondo                                                          |
| `--muted` / `--*-soft`                | `#F1EADF`             | Papel un tono más hondo: bloques y fondos de sección                    |
| `--card`                              | `#FFFFFF`             | Tarjetas, formularios, checkout                                         |
| `--foreground` / `--navy`             | `#26324A`             | Texto, foco y pie                                                       |
| `--muted-foreground`                  | `#4F5568`             | Texto secundario                                                        |
| `--action` / `--action-hover`         | `#B84A31` / `#A9432C` | **Botón principal** terracota, con texto blanco                         |
| `--primary`                           | `#A33F33`             | Coral tinta: enlaces y acentos de texto                                 |
| `--night`                             | `#1B2147`             | Cierre de cada landing (con estrellas) y redes                          |
| `--sage`                              | `#8AC8BC`             | Salvia: corazón del logo, Familias                                      |
| `--peach` `--mint` `--sky` `--butter` | pasteles              | Solo detalles chicos (chips, números), nunca fondos de sección ni texto |
| `--success`                           | `#245D4F`             | Íconos de confianza                                                     |

Contrastes verificados (WCAG 2.2 AA): blanco sobre terracota 5,2:1 (hover 6,0:1) · azul sobre papel 11,6:1 · coral tinta sobre papel 5,8:1 · gris sobre papel 5,9:1 · blanco sobre noche 15:1.

**Un tono por público** (`AUDIENCE_TONES` en `site-header.tsx`), solo como punto de contexto en el menú y el pie; el botón de acción es el mismo en todo el sitio:

| Público                 | Punto     | Texto     |
| ----------------------- | --------- | --------- |
| Familias                | `#5FAE9F` | `#2F6F66` |
| Celebraciones (Eventos) | `#FF8F7A` | `#A33F33` |
| Profesionales           | `#8C79C9` | `#5B4A99` |

### Ritmo de fondos de la portada (4 dic 2026, marketing + diseño)

Dos secciones seguidas nunca comparten fondo. La portada va así:

1. Hero en papel (`--background`).
2. Personaje gratis en menta (`--mint`), con borde fino. Es la única franja de color: marca el momento de conversión.
3. «Nuestra propuesta» en blanco (`--card`), para que resalten las ilustraciones pastel de cada línea.
4. Preguntas frecuentes en papel hondo (`--muted`), una zona tranquila de lectura.
5. Cierre en noche (`--night`), con estrellas.

## Tipografía (`apps/web/src/lib/fonts.ts`, con `next/font`)

- **Fraunces** (eje SOFT 50, peso 500): títulos, logo y frases destacadas. Itálica terracota para la palabra clave del hero.
- **Figtree**: interfaz, botones, menú, formularios y textos de lectura.
- **Caveat**: solo rótulos manuscritos muy cortos. Nunca párrafos.
- **Dentro del producto** (no es la marca del sitio): Quicksand (`--font-rounded`) para el texto del cuento de 0 a 6 años y las piezas del kit; Andika de 7 a 8; Fraunces de 9 en adelante; Amatic SC en las portadas. Tienen que verse igual que el PDF.

## Componentes

- Botones de 44 px de alto como mínimo, terracota con texto blanco en Figtree semibold, esquinas de 10 px y sombra mínima (sin brillo de color).
- Campos de formulario con las mismas esquinas de 10 px.
- Tarjetas blancas con borde fino `#E6DCCB`; en las secciones editoriales («¿Para quién es?») sin tarjeta: una línea arriba, la imagen grande y el título en Fraunces.
- Logo: "StoryNido" en Fraunces, azul profundo, con dos corazones (terracota y salvia). Favicon: círculo navy con los corazones. **Pendiente: logo definitivo de diseñador y búsqueda de marca registrada.**
- Hero de la home: tapas de tres cuentos de muestra en abanico y la foto de quien se ve en la del medio («su foto → su personaje»), con el rótulo «Imagen ilustrativa».
- Login: en escritorio, el libro de muestra abierto al lado del formulario.
- Cierre de cada landing en azul noche con estrellas y una luna, con el botón terracota.
- Pie navy, sin selector de país (la venta es global y el envío se calcula por país). El idioma se detecta por IP y se cambia en el pie o en "Mi cuenta".

## Dentro de los libros: dirección de arte

La marca del sitio es suave; los libros llevan **colores ricos y memorables**. Cada prompt de imagen termina con un bloque fijo (`artDirection` en `packages/shared/src/models/art-direction.ts`) que el admin no puede quitar:

- **Paleta por historia** (campo `palette`, editable en el admin; si falta, la del público): `magic`, `adventure`, `bedtime`, `nature`, `celebration` y `learning`, con 5 HEX cada una.
- **Criterio por edad:** 2–3 personajes grandes y fondos simples; 4–5 color y una acción clara; 6–8 composición cinematográfica; 9–12 más dramatismo, nada aniñado.
- **Encuadre con intención** (plano general, medio, primer plano emocional) y el protagonista como foco.
- **Qué evitar:** caras fotográficas, piel plástica, brillo excesivo, 3D genérico, anatomía rara, objetos al azar, texto en la imagen y cambios de estilo entre páginas.
- La dirección queda guardada en la muestra y se congela en el pedido: **el libro final se ilustra igual que la muestra aprobada.**
- No se copian estilos de ilustradores ni personajes protegidos.

## Movimiento

Flotación suave del libro del hero (CSS), transiciones de 150 a 250 ms. Siempre respetar `prefers-reduced-motion`. **Sin animaciones continuas en el checkout.**

## Pendiente

- Aplicar la v4 al admin y a los emails.
- Libros de ejemplo por estilo para la muestra (aprobado, ~USD 3).
- Portadas del catálogo regeneradas con la dirección de arte nueva, después de la prueba antes/después.
- Fotos y video del libro impreso real.
