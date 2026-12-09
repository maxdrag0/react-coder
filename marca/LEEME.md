# Los originales de la marca

Acá viven los archivos **de origen**, no los que usa la tienda. Si hay que
rehacer un ícono, se rehace desde acá.

| Archivo | Qué es |
|---|---|
| `logo-completo.png` | **El bueno.** 1024×1024, con el texto, **con transparencia de verdad** (el 89% de los píxeles en alpha 0 y los bordes suaves). |
| `logo-completo-fondo.jpeg` | El mismo logo pero sobre el azul `#0d152a`, sin transparencia. Queda como respaldo. |

**Usá siempre el PNG.** Del JPEG hay que descontar el fondo píxel por
píxel y eso deja un contorno oscuro en los bordes, que se nota sobre
cualquier fondo claro.

## Qué usa la tienda

**No sale un solo archivo para todo**, porque cada lugar pide algo
distinto.

| Dónde va | Archivo | Qué lleva |
|---|---|---|
| Pestaña del navegador | `public/favicon.ico` (16, 32 y 48 adentro) | Solo **la P con la flecha**, sobre baldosa azul |
| Android, pantalla de inicio | `public/icono-192.png` | El estallido entero, sobre baldosa azul |
| iPhone, pantalla de inicio | `public/apple-touch-icon.png` | Lo mismo, 180px |
| Barra de arriba | `src/components/NavBar/Logo/assets/logo-piromad.png` | El estallido entero, **transparente** |
| Pantalla de login | `src/components/auth/AuthCard/logo-completo.png` | El logo **con el texto**, transparente |

Los primeros tres se declaran en `index.html`; los otros dos los importan
`Logo.jsx` y `AuthCard.jsx`.

### Por qué dos de ellos llevan fondo

**La pestaña mide 16 o 32 píxeles.** El estallido entero ahí se empasta:
los rayos finos se vuelven una mancha naranja. Por eso el favicon lleva un
recorte cerrado —la P con la flecha, que es la parte maciza— y una baldosa
azul que le da silueta. Sin la baldosa el dibujo flota y se pierde contra
la barra del navegador.

**Los de pantalla de inicio son opacos a propósito, y no es gusto:** iOS
NO respeta la transparencia en el `apple-touch-icon`, la rellena de negro.
Un PNG transparente ahí se ve como un cuadrado negro. Android, por su
lado, recorta los íconos en círculo o en cuadrado redondeado según el
teléfono, y sin fondo queda un dibujo flotando.

El azul es `#0d152a`, el mismo del logo original y el de la tienda.

## Cómo se recortó

Todo sale del PNG de 1024×1024, midiendo sobre el canal alpha:

| Recorte | Coordenadas |
|---|---|
| Logo completo (con texto) | x 102..921, y 169..855 |
| Estallido con la P | x 319..704, y 169..614 |
| Solo la parte maciza (la P con la flecha) | x 388..629, y 288..584 |

El último no se eligió a ojo: se erosionó la máscara de opacidad con un
radio de 14px, que hace desaparecer los rayos finos y deja solo lo sólido.

A cada recorte se le agrega un poco de aire y se centra en un lienzo
cuadrado. El aire no es estética: un ícono que toca el borde se ve
recortado cuando el navegador o el teléfono le redondean las esquinas.

De ahí se achica a cada tamaño promediando en alpha premultiplicado —sin
eso, los píxeles transparentes aportan su color al promedio y los bordes
salen sucios—. **Nunca se agranda**: estirar no agrega detalle, solo peso.

## Si cambia el logo

Reemplazá `logo-completo.png` y volvé a generar los cinco archivos de
arriba. Ojo con tres cosas:

- **Los recortes cambian.** Las coordenadas de arriba valen para este
  archivo y nada más.
- **Mirá el de 32px antes de darlo por bueno.** Un logo con detalle fino
  se convierte en una mancha a ese tamaño, y es el que más se ve.
- **Los dos de pantalla de inicio tienen que quedar opacos**, por lo de
  iOS.
