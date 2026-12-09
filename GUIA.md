# Guía para encontrar y editar cosas

Dónde está cada cosa y cómo tocarla sin romper nada. Pensado para buscar
rápido: si no encontrás algo acá, abrí el archivo que más se le parezca —
todos tienen un comentario arriba explicando por qué existen.

**Antes de tocar:** `npm test` tiene que pasar antes y después. Si algo se
rompe, el test te dice qué suposición cambiaste.

---

## 1. Textos que ve la gente

### El mensaje de WhatsApp

| Qué | Archivo |
|---|---|
| El que se arma al contactar por un **pedido** (link del teléfono en la tabla) | `src/utils/mensajeWhatsapp.js` → `mensajeDePedido` |
| El que acompaña al **presupuesto en PDF** (botón WhatsApp en Gestionar) | `src/pages/Admin/compartirPresupuesto.js` → `mensajeDePresupuesto` |

### Los mails automáticos

Los dos viven en el mismo archivo: **`api/_lib/mailPedido.js`**

| Qué | Función |
|---|---|
| Asunto del aviso que te llega a vos | `asuntoDeAviso` |
| Cuerpo del aviso (HTML y texto) | `cuerpoDeAviso` |
| Asunto de la confirmación al cliente | `asuntoDeConfirmacion` |
| Cuerpo de la confirmación | `cuerpoDeConfirmacion` |

Cada función devuelve `{ html, texto }`. **Editá las dos versiones**: hay
clientes de correo que no muestran HTML, y el texto plano también pesa
para no caer en spam.

La dirección desde la que salen está en `api/_lib/avisarPedido.js`,
constante `REMITENTE`.

### El mail de "confirmá tu email"

**`api/_lib/mailVerificacion.js`** (`ASUNTO` y `cuerpoDeVerificacion`), que
manda **`api/verificar.js`**. El remitente es la constante `REMITENTE` de
ese mismo archivo.

Este mail **ya no lo manda Firebase**, y conviene saber por qué antes de
tocarlo. Firebase no deja cambiar la *action URL* de sus mails: la consola
manda un `PATCH` a `notification.sendEmail.callbackUri` y el backend
contesta **400**. Es un candado de Google contra el phishing, no algo que
se arregle configurando el proyecto. Tampoco sirve apuntarla al dominio
propio con `/__/auth/action`: esa ruta está reservada.

La vuelta: el Admin SDK genera el link, y de ese link solo se usa el
`oobCode` —el código de un solo uso—. Con eso se arma la dirección contra
`/auth/accion`, que es la pantalla propia. Eso vive en
`api/_lib/linkDeAccion.js`. **La action URL del proyecto queda como está:
no hay que tocarla.**

El mail de **recuperar contraseña** sigue siendo el de Firebase (inglés,
remitente de Google). Pasarlo acá es posible pero necesita cuidado: ese
endpoint no puede pedir sesión, así que queda abierto.

### El presupuesto que se le manda al cliente

| Qué | Archivo |
|---|---|
| Los renglones y los totales (los tres formatos los usan) | `src/pages/Admin/lineasPresupuesto.js` |
| El Excel | `src/pages/Admin/exportarPresupuesto.js` |
| La hoja para imprimir / Ctrl+P | `src/pages/Admin/PresupuestoImprimible.jsx` |
| El PDF que se manda por WhatsApp | `src/pages/Admin/pdfPresupuesto.js` |

**Si cambiás un número, cambialo en `lineasPresupuesto`**, que es de donde
los tres toman la cuenta. Si tocás uno solo, el cliente recibe dos totales
distintos del mismo pedido.

### Textos sueltos de la tienda

Están en el componente de cada pantalla, en `src/pages/`. Los más
buscados:

- Carrito y el modal de "pedido enviado": `src/pages/Carrito/Carrito.jsx`
- El cartel de "falta verificar el mail":
  `src/components/auth/VerificacionPendiente/VerificacionPendiente.jsx`
- La pantalla a la que llegan los links de los mails de Firebase:
  `src/pages/Auth/AccionMail.jsx`
- La card del catálogo, con el botón de agregar sin entrar:
  `src/components/Item/Item.jsx` y `src/components/Item/AgregarRapido.jsx`
- El aviso de "ya tenés N en el carrito" del detalle:
  `src/components/ItemDetails/YaEnCarrito.jsx`
- El botón de volver del detalle, y a dónde vuelve:
  `src/components/common/Volver/destinoDeVuelta.js`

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

- **Nombre que aparece en los mails**: ⚙️ Configuración → General →
  Nombre público.
- **Plantillas de los mails de verificar / recuperar contraseña**:
  Authentication → Templates. El idioma ya se fija desde el código
  (`src/utils/firebase.js`, `auth.languageCode`).
- **Dominios autorizados**: Authentication → Settings.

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
