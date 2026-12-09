# Guía para encontrar y editar cosas

Dónde está cada cosa y cómo tocarla sin romper nada. Pensado para buscar
rápido: si no encontrás algo acá, abrí el archivo que más se le parezca —
todos tienen un comentario arriba explicando por qué existen.

**Antes de tocar:** `npm test` tiene que pasar antes y después. Si algo se
rompe, el test te dice qué suposición cambiaste.

---

## 1. Textos que ve la gente

### Índice rápido: todo lo que alguien recibe

| Lo que recibe | Quién lo recibe | Cuándo | Archivo |
|---|---|---|---|
| Mail **"Pedido nuevo de ..."** | Vos | Entra un pedido | `api/_lib/mailPedido.js` → `asuntoDeAviso` + `cuerpoDeAviso` |
| Mail **"Recibimos tu pedido"** | El cliente | Entra un pedido | `api/_lib/mailPedido.js` → `asuntoDeConfirmacion` + `cuerpoDeConfirmacion` |
| Mail **"Confirmá tu email"** | El cliente | Se registra con mail | `api/_lib/mailVerificacion.js` → `ASUNTO` + `cuerpoDeVerificacion` |
| Mail **recuperar contraseña** | El cliente | Pide recuperarla | **No es nuestro**: lo manda Firebase (ver más abajo) |
| **WhatsApp** por un pedido | El cliente | Tocás el teléfono en la tabla de pedidos | `src/utils/mensajeWhatsapp.js` → `mensajeDePedido` |
| **WhatsApp** con el presupuesto | El cliente | Botón WhatsApp en Gestionar pedido | `src/pages/Admin/compartirPresupuesto.js` → `mensajeDePresupuesto` |
| **PDF** del presupuesto | El cliente | Va adjunto al WhatsApp o se descarga | `src/pages/Admin/pdfPresupuesto.js` |
| **Excel** del presupuesto | Vos | Botón "Exportar presupuesto" | `src/pages/Admin/exportarPresupuesto.js` |
| **Hoja para imprimir** | El cliente | Ctrl+P desde Gestionar | `src/pages/Admin/PresupuestoImprimible.jsx` |

**Truco para encontrar cualquier texto:** copiá un pedazo del texto que
querés cambiar y buscalo en todo el proyecto. En VS Code es
`Ctrl+Shift+F`. Casi siempre aparece una sola vez.

---

### Los dos mails de un pedido

Viven juntos en **`api/_lib/mailPedido.js`**, y son mails distintos a
propósito: a vos te importa **cómo atender** el pedido, al cliente le
importa **si entró y qué pasa ahora**.

| Función | Qué es | Buscá este texto |
|---|---|---|
| `asuntoDeAviso` | El asunto del tuyo. Es lo que se lee en la notificación del teléfono, donde decidís si lo abrís ahora | `Pedido nuevo de` |
| `cuerpoDeAviso` | El tuyo: cliente, teléfono, envío, productos, total y el link directo a la pantalla del pedido | `Entró un pedido nuevo.` |
| `asuntoDeConfirmacion` | El asunto del cliente | `Recibimos tu pedido — PiroMAD` |
| `cuerpoDeConfirmacion` | El del cliente: qué pidió, el total y **qué pasa ahora** | `Recibimos tu pedido. Esto es lo que pediste:` |

**Cada función devuelve `{ html, texto }` y hay que editar LAS DOS.** Hay
clientes de correo que no muestran HTML, y el texto plano también pesa
para no caer en spam. Si cambiás una sola, media gente ve lo viejo.

**La frase que más importa** del mail al cliente es la variable
`queSigue`, que está dos veces (en `texto` y en `html`):

> *"Te contactamos para coordinar el pago y el envío."*

Es lo que evita que la persona se quede esperando una pantalla de pago que
no existe. La misma idea se repite en la pantalla del carrito
(`src/pages/Carrito/Carrito.jsx`, clase `carrito-aviso`), en el modal de
"Pedido enviado" y en el pie (`src/components/Footer/Footer.jsx`): **si
cambiás cómo se cobra, son los cuatro lugares a revisar.**

**El costo nunca entra en estos mails.** Un mail se reenvía sin pensarlo.

**Quién los manda:** `api/_lib/avisarPedido.js`. Ahí está el remitente
(`REMITENTE`) y la regla de que **un fallo del mail no voltea el pedido**:
cuando esto corre el pedido ya está escrito y el cliente ya vio que salió.

**A dónde te llega el tuyo:** variable `MAIL_AVISOS` en Vercel (sección 5).

---

### El mail de "Confirmá tu email"

**`api/_lib/mailVerificacion.js`** — `ASUNTO` y `cuerpoDeVerificacion`.
También devuelve `{ html, texto }`: editá las dos.
Lo manda **`api/verificar.js`**, y el remitente es la constante
`REMITENTE` de ese archivo.

Buscá `Confirmá tu email para poder enviar pedidos` para caer parado.

El mail explica **por qué** se verifica, y eso no es relleno: el pedido
viaja sin pago y el mail es la única forma de contactar a quien lo hizo.
Una dirección mal escrita es un pedido que nadie puede atender.

#### Por qué este mail no lo manda Firebase (leer antes de tocar)

Firebase **no deja cambiar la *action URL*** de sus mails: la consola
manda un `PATCH` a `notification.sendEmail.callbackUri` y el backend
contesta **400**. Es un candado de Google contra el phishing, no algo que
se arregle configurando el proyecto. Apuntarla al dominio propio con
`/__/auth/action` tampoco sirve: esa ruta está reservada por Firebase.

La vuelta: el Admin SDK **genera** el link, y de ese link lo único que
vale es el `oobCode` —un código de un solo uso que valida el servidor de
Firebase—. Con ese código armamos la dirección nosotros, contra
`/auth/accion`, que es nuestra pantalla. Eso vive en
**`api/_lib/linkDeAccion.js`**.

**La action URL del proyecto queda como está. No hay que tocarla.**

La pantalla a la que lleva el link es `src/pages/Auth/AccionMail.jsx`.

#### El de recuperar contraseña sigue siendo de Firebase

En inglés y con remitente de Google. Se edita en la consola de Firebase
(Authentication → Templates), con el mismo candado: el texto sí, la action
URL no.

Pasarlo acá es posible —la misma vuelta del `oobCode` sirve, y
`AccionMail.jsx` ya sabe manejar `resetPassword`— pero necesita otro
cuidado: ese endpoint **no puede pedir sesión**, porque quien olvidó la
contraseña no puede iniciarla. Queda abierto a internet, así que hay que
limitarlo por IP y contestar siempre lo mismo exista o no la cuenta, para
que no sirva para averiguar quién tiene cuenta.

---

### Los dos mensajes de WhatsApp

| Función | Dónde se dispara | Buscá este texto |
|---|---|---|
| `mensajeDePedido` en `src/utils/mensajeWhatsapp.js` | El teléfono del cliente en la tabla de pedidos | `¿Coordinamos el pago y el envío?` |
| `mensajeDePresupuesto` en `src/pages/Admin/compartirPresupuesto.js` | Botón WhatsApp en Gestionar pedido | `Te paso el presupuesto:` |

Los dos arrancan con **"Hola {nombre de pila}!"** y se arman renglón por
renglón, descartando lo que falte: un pedido viejo o incompleto da un
mensaje más corto, nunca uno con `undefined` adentro.

**Diferencias que conviene conocer antes de editarlos:**

- `mensajeDePedido` corta la lista en **6 renglones** (constante
  `MAX_RENGLONES`) y resume el sobrante. Un WhatsApp de treinta renglones
  no se lee.
- `mensajeDePresupuesto` lleva solo productos y total: **el detalle va en
  el PDF** que se adjunta.
- Si el pedido es un **presupuesto** los dos cambian el final: no hay
  total que prometer, se ofrece pasarlo.
- Los `*asteriscos*` en `mensajeDePresupuesto` son negrita de WhatsApp.
- Los saltos de línea viajan como `%0A` gracias a `encodeURIComponent` en
  `linkDeWhatsapp`. Si armás el link a mano, se pierden.

**El PDF no viaja por el link de `wa.me`**: un link solo lleva texto. Se
adjunta con el menú de compartir del teléfono
(`navigator.share` con archivos), y si el navegador no puede, el PDF se
descarga y se abre WhatsApp con el texto. Eso está en
`compartirPresupuesto` del mismo archivo.

---

### El presupuesto: tres formatos, una sola cuenta

| Qué | Archivo |
|---|---|
| **Los renglones y los totales** (los tres formatos los usan) | `src/pages/Admin/lineasPresupuesto.js` |
| El Excel | `src/pages/Admin/exportarPresupuesto.js` |
| La hoja para imprimir / Ctrl+P | `src/pages/Admin/PresupuestoImprimible.jsx` |
| El PDF que se manda por WhatsApp | `src/pages/Admin/pdfPresupuesto.js` |

**Si cambiás un número, cambialo en `lineasPresupuesto`**, que es de donde
los tres toman la cuenta. Si tocás uno solo, el cliente recibe dos totales
distintos del mismo pedido.

El texto del pie —*"Los precios pueden cambiar sin aviso. Este presupuesto
no reserva stock."*— está **repetido** en `pdfPresupuesto.js` y en
`PresupuestoImprimible.jsx`. Si lo cambiás, cambialo en los dos.

Y el aviso de que **falta cotizar algún renglón** aparece en los tres
formatos y en el WhatsApp. Está ahí a propósito: mandar un total que deja
un producto afuera en silencio es cotizar de menos, y lo descubre el
cliente.

---

### Textos sueltos de la tienda

Están en el componente de cada pantalla. Los más buscados:

| Texto | Archivo |
|---|---|
| "Los precios pueden sufrir modificaciones sin previo aviso" (catálogo y ficha) | `src/components/common/AvisoPrecios/AvisoPrecios.jsx` |
| El carrito y el modal de "pedido enviado" | `src/pages/Carrito/Carrito.jsx` |
| El cartel de "falta verificar el mail" | `src/components/auth/VerificacionPendiente/VerificacionPendiente.jsx` |
| La pantalla donde caen los links de los mails | `src/pages/Auth/AccionMail.jsx` |
| "Consultar precio" (modo presupuesto) | `src/components/common/Precio/ConsultarPrecio.jsx` |
| La card del catálogo y su botón de agregar | `src/components/Item/Item.jsx` y `src/components/Item/AgregarRapido.jsx` |
| "Ya tenés N en el carrito" (en la ficha) | `src/components/ItemDetails/YaEnCarrito.jsx` |
| El botón de volver de la ficha, y a dónde vuelve | `src/components/common/Volver/destinoDeVuelta.js` |
| Los errores de login y registro traducidos | `src/constants/authErrors.js` |

### Los filtros del catálogo viven en la URL

`/products/Morteros?marcas=Punto%20Austral&hasta=5000&search=torta`

Marca, tope de precio y búsqueda son parámetros, no estado de la pantalla.
Eso es lo que hace que entrar a un producto y volver conserve los filtros, y
que un filtro se pueda pasar por WhatsApp. El menú PRODUCTOS apunta a
`/products` pelado, así que entrar por ahí los limpia.

Se arma en `src/pages/Products/Products.jsx`.

El campo de búsqueda es el de la barra de arriba
(`src/components/NavBar/NavBar.jsx`) y escribe `?search=` en la URL. Ojo
con ese archivo: el campo se sincroniza en los dos sentidos —escribís y va
a la URL; cambiás de pantalla y el campo se pone al día— y es fácil dejar
un efecto que navegue cuando no corresponde. Ya pasó una vez: entrar a un
producto desde una búsqueda rebotaba al catálogo, siempre. Por eso hay un
`tipeado` explícito: solo navega si la persona escribió.

---

## 2. Precios: cómo funciona (leer antes de tocar)

Esto es lo más delicado del proyecto. **El cliente nunca tiene que poder
ver tu costo.**

```
costos/{codigo}        ← lo que te sale a vos.      SOLO ADMIN
config/margen          ← tu porcentaje.             SOLO ADMIN
products/{codigo}      ← costo + margen, ya hecho.  PÚBLICO
```

La cuenta **se hace al guardar**, en el panel, nunca en el navegador del
cliente. Si se hiciera ahí, el porcentaje tendría que viajar hasta el
visitante, y con el precio final a la vista eso revela el costo: es una
división.

| Qué | Archivo |
|---|---|
| La cuenta costo → precio público | `src/constants/recargo.js` |
| Traducción entre los dos mundos | `src/pages/Admin/conCosto.js` |
| Qué precios quedaron desfasados | `src/pages/Admin/recalcularPrecios.js` |
| La pantalla del porcentaje | `src/pages/Admin/RecargoEditor.jsx` |

**Si cambiás el porcentaje:** Panel → Precios → el botón te dice cuántos
precios va a tocar y los reescribe todos en un solo lote. Si dice
"Actualizar N precios" sin que hayas cambiado nada, es que hay N
productos publicando algo distinto de lo que corresponde: apretalo.

**Hay un test que falla si alguien conecta el margen del lado del
cliente**: `tests/unit/recargoCableado.test.js`. Si lo ves fallar, no lo
arregles tocando el test.

---

## 3. Un pedido, de punta a punta

```
Carrito.jsx  →  POST /api/orden  →  Firestore  →  mails
```

| Paso | Archivo |
|---|---|
| El carrito y el botón de enviar | `src/pages/Carrito/Carrito.jsx` |
| El servidor que lo valida y cotiza | `api/orden.js` |
| Qué forma tiene que tener el cuerpo | `api/_lib/validarCuerpo.js` |
| Que los precios del carrito sigan valiendo | `api/_lib/validarOrden.js` |
| Los mails | `api/_lib/avisarPedido.js` |
| El número de orden | `src/constants/idPedido.js` |

**El total lo calcula el servidor leyendo el catálogo**, nunca el
navegador. Eso es lo que impide que un carrito manipulado se cobre solo.

### Los estados

`src/constants/estadoPedido.js`. Para agregar uno, se agrega ahí y
aparece solo en el panel y en los filtros.

---

## 4. El panel

| Pestaña | Archivo |
|---|---|
| Productos | `src/pages/Admin/TablaProductos.jsx` + `ProductoModal.jsx` |
| Pedidos | `src/pages/Admin/TablaPedidos.jsx` + `FiltrosPedidos.jsx` |
| Un pedido en detalle | `src/pages/Admin/GestionarPedido.jsx` |
| Clientes | `src/pages/Admin/Clientes/` |
| Precios | `src/pages/Admin/RecargoEditor.jsx` + `ModoPrecios.jsx` |
| Subir lista | `src/pages/Admin/ListaPrecios/` |

La pestaña abierta vive en la URL (`/admin?tab=pedidos`), así que se puede
guardar como link y el botón de atrás del navegador funciona.

---

## 5. Cosas que se configuran afuera del código

### Variables en Vercel

| Variable | Qué es | Tipo |
|---|---|---|
| `RESEND_API_KEY` | para mandar los mails | **Secret** |
| `MAIL_AVISOS` | tu casilla, donde llega el aviso de pedido | Config |
| `SITIO_URL` | opcional; por defecto `https://www.piromad.com` | Config |
| `VITE_*` | la configuración de Firebase | Config |

**Al agregar una variable hay que hacer Redeploy**: las funciones toman
las variables al construirse.

### Firebase (consola)

- **Plantilla del mail de recuperar contraseña**: Authentication →
  Templates. Es **el único mail que sigue mandando Firebase**: el de
  verificar lo manda la tienda (sección 1). El idioma se fija desde el
  código (`src/utils/firebase.js`, `auth.languageCode`).
  **La *action URL* de esa pantalla no se puede cambiar** —Firebase
  contesta 400—, y no hace falta tocarla.
- **Nombre que aparece en el mail de Firebase**: ⚙️ Configuración →
  General → Nombre público. No afecta a los mails de la tienda, que salen
  por Resend: ese remitente está en el código.
- **Dominios autorizados**: Authentication → Settings. `piromad.com` y
  `www.piromad.com` tienen que estar o el registro falla.

### Reglas de Firestore

`firestore.rules`. Para desplegarlas: `npm run rules`.

**Una colección sin regla está cerrada**: si agregás una nueva al código,
acordate de la regla o todo va a fallar con "permission denied".

---

## 6. Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | levanta la tienda en local |
| `npm test` | todo: unitarios + reglas (necesita el emulador) |
| `npm run test:unit` | solo los unitarios, más rápido |
| `npm run lint` | revisa el código |
| `npm run build` | compila como lo hace Vercel |
| `npm run rules` | **despliega las reglas a producción** |
| `npm run republicar-precios` | informa qué precios están desfasados; con `-- --aplicar --margen=35` los reescribe |

Los scripts que escriben en producción **informan por defecto** y sólo
escriben con `--aplicar`. Leé el informe antes.

---

## 7. Cómo agregar algo nuevo sin romper

1. **Buscá el test que ya cubre lo parecido.** Los tests describen *por
   qué* las cosas son como son, no sólo qué hacen.
2. **Escribí el test primero** y miralo fallar. Un test que pasa de una no
   prueba nada.
3. **Si algo que ya existía falla**, pensá si cambiaste una decisión. Si
   la cambiaste a propósito, el test se reescribe con el motivo nuevo; si
   no, es un bug tuyo.
4. `npm run lint` y `npm run build` antes de subir.

Los comentarios del código explican **por qué**, no qué. Si cambiás el
por qué, cambiá el comentario: un comentario que miente es peor que
ninguno.
