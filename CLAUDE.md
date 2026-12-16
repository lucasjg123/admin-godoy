# Admin Godoy

Sistema interno de administración de consorcios (edificios y sus departamentos). Arma y envía las **expensas** de cada depto, lleva la **cobranza** (quién pagó qué mes) y emite el **recibo** de cada cobranza.

- **Back:** NestJS + Prisma (MySQL), puerto 3001. Arma PDFs, manda mails y coordina todo.
- **Front:** Next.js, puerto 3000.
- **n8n** (puerto 5678): automatizaciones. Hoy lee y escribe la planilla de pagos de Google Sheets.
- Todo corre en Docker: `docker-compose-dev.yml`.

## Vocabulario del negocio

Un nombre = un concepto. Usar estos nombres en el código (módulos, rutas, funciones) y en la charla.

| Término | Qué es |
|---|---|
| **Expensa** | Lo que paga cada depto por mes (monto, vencimientos, nota). |
| **Gasto común** | El gasto del edificio en el mes (monto y vencimientos), del que salen las expensas. |
| **Importar expensas** | Cargar el PDF que manda la administración: un listado de cupones, uno por depto, con monto, fechas, etc. Actualiza el gasto común y las expensas. |
| **Cobranza** | El proceso de cobrar: saber qué meses pagó cada depto y registrar los pagos. **Cobranza > recibo.** |
| **Recibo** | El comprobante de una cobranza (PDF). Enviar el recibo es lo que dispara registrar el pago. |
| **Planilla de pagos** | Google Sheets, una por edificio, una pestaña por año, fila = depto y columna = mes. Es la **fuente de verdad** de los pagos. Un mes está pago si su celda no está vacía (se escribe `P.T. d/M`). |
| **Período personalizado** | Recibo con un período que no son meses de la planilla. Es poco usual y queda **fuera de la automatización**: no registra el pago, solo manda el recibo. |

## Mapa del back (módulos y endpoints)

```
cobranza/                  estado y registro de pagos
  GET  /cobranza/estado-pagos/:id_depto?anio=2026
  POST /cobranza/registrar-pago         orquestador ("Enviar recibo"): recibo PDF → planilla (n8n) → mail
  cobranza.service                      el orquestador; usa a recibos, planilla y mail
  planilla-pagos.service                único lugar que habla con n8n (callN8n, sheetId del edificio)

recibos/                   comprobante de cobranza
  POST /recibos/vista-previa            PDF (vista previa / descarga), responde 200
  recibos.service                       crearPdf() = PDF, adjuntarPdf() = el mismo PDF en memoria para el mail

expensas/
  GET   /edificios/:id_edif/expensas            (+ /depto/:id_depto, /pdf)
  POST  /edificios/:id_edif/expensas/:id_exp/send
  PATCH /edificios/:id_edif/expensas/:id
  importar/                (se usa desde Postman)
    POST /expensas/importar/parse                 muestra cómo se va a leer el PDF
    POST /expensas/importar/edificio/:id_edif     actualiza gasto común + expensas de cada depto

gastos-comunes/   GET/PATCH /edificios/:id_edif/gastos-comunes
departamentos/    GET /departamentos/search, GET/PATCH /departamentos/:id, titulares del depto
titulares/        PATCH /titulares/:id
edificios/        GET /edificios, GET /edificios/:id
mail/ printer/ prisma/    servicios de apoyo (mail, PDF, base)
```

## Mapa del front (capas, decidido el 2026-12-10)

```
app/                 solo rutas de Next: cada page.tsx muestra su vista
  page.tsx           "/" redirige a /cobranza (no tiene pantalla propia; decidido el 2026-12-14)
  cobranza/page.tsx  → views/cobranza
  expensas/page.tsx  → views/expensas
views/<vista>/       PANTALLAS: <vista>.view.tsx · components/ · features/ · hooks/ (solo si hacen falta) · lógica de pantalla (.ts)
  cobranza/          "/cobranza": components/ (buscador, tabla-deptos) · features/recibo (modal, periodo, resultado-envio) · features/titulares (modal)
  expensas/          lista de expensas, panel de gasto común, envío masivo, edificio.store
api/                 TODO LO QUE HABLA CON EL BACK (espejo de los módulos de Nest): axios.ts · api-error.ts
  <módulo>/          <módulo>.api.ts · <módulo>.hooks.tsx · <singular>.schema.ts · <módulo>.store.ts
                     cobranza · recibos · expensas · gastos-comunes · edificios · departamentos · titulares
components/ hooks/ lib/ types/    compartido (navbar, confirm-dialog, ui/ de shadcn, use-toast-error, formats, meses)
```

- **Dependencias:** `app/ → views/ → api/ → back`. `api/` nunca importa de `views/`; las vistas no se importan entre sí; entre módulos de `api/`, la misma regla del back (cobranza usa a recibos, nunca al revés).
- **`components/` o `features/`** (decidido el 2026-12-16): si solo recibe props y dibuja o avisa, va en `components/`; si resuelve una tarea de punta a punta (formulario, estado, llamadas al back), va en `features/<tarea>/`, con su entrada `<tarea>.tsx`, su lógica `.ts` y sus `components/`. Si otra vista la necesita, se sube a un `features/` compartido, nunca a `views/` (ahí cada carpeta es una pantalla con ruta).
- **Hooks:** si llaman al back (`useSendRecibo`, `useExpensa`) van en `api/<módulo>/`; si manejan el comportamiento de una pantalla (`useSendExpensasMasivo`) van en `views/<vista>/hooks/`. El hook nunca hace HTTP: llama a la función de `<módulo>.api.ts`.
- **Stores:** si guardan datos del back (`expensas.store`) van en `api/`; si guardan estado de la pantalla (`edificio.store`, edificio elegido) van en la vista.
- **Pensando en Angular:** la lógica que no necesita React va en `.ts` comunes (sin hooks), así pasa tal cual. `api/<módulo>/` ≈ service con `HttpClient`; `views/` ≈ componentes de cada pantalla.

## Reglas de diseño (afirmadas)

- **El controller delega, el service hace.** El controller solo recibe HTTP (params, body, pipes) y llama al service.
- **Un módulo = un concepto del negocio.** Si un service hace varias cosas distintas (PDF + n8n + mail), se separa.
- **Cobranza usa a recibos, nunca al revés.** Recibos no sabe nada de n8n ni de la planilla.
- **Lo externo va en su propio service** (n8n, mail, PDF), así se encuentra rápido y se prueba aparte.
- El front **nunca** llama directo a n8n: todo pasa por el back.
- Los `POST` que crean o registran algo responden **201 Created**, el valor por defecto de Nest (decidido el 2026-12-08).
- Un `POST` que **no crea nada** (ej. `POST /recibos/vista-previa`, solo arma un PDF) responde **200** con `@HttpCode(200)` (decidido el 2026-12-09).

## Comandos

- Back (build + tests): `docker compose -f docker-compose-dev.yml exec backend sh -c "npm run build && npx jest"`
- Front (tipos + tests): `docker compose -f docker-compose-dev.yml exec frontend npm run check`

## Cuidados

- ⚠️ **Las planillas de Google son producción** (pagos reales). Nunca borrar ni sobreescribir datos de deptos reales. Las pruebas de escritura van contra la copia "Ambar - PRUEBA" (`N8N_SHEET_ID_PRUEBA` en `backend/.env`).
- `docs/` está ignorado por git: ahí quedan los planes y el workflow de n8n, solo locales.

## Explicaciones guardadas

Antes de volver a explicar uno de estos temas, leer el archivo y partir de ahí:

- **Manejo de errores** (`try/catch`, cómo responde Nest, `callN8n` y sus 3 finales, cómo arma n8n el error, casos del mail en `registrarPago`): `docs/Manejo-de-errores.md`.

## Cómo trabajamos

- El objetivo no es solo que funcione: el usuario quiere **entender por qué y cómo** se hacen las cosas en su sistema. Explicar el porqué, corto y sobre el código real.
- El usuario arma su mapa en Obsidian (canvas). Se le proponen los nodos y él los dibuja.
- Lo que se aprende o se decide sobre el sistema (vocabulario, estructura, reglas) se anota en este archivo.

## Pendientes estructurales

> **En curso (2026-12-09):** bloque de cambios de cobranza/recibos (DTO, nombres de recibos, respuesta de registrar-pago). Plan, decisiones y dudas en `docs/Bloque-cobranza-recibos.md`: es la fuente de verdad, leerlo antes de seguir.

- **Importar expensas:** `parse` es tedioso para revisar cómo se leyó el PDF → mejorar. Revisar también qué toca `importar/edificio` (gasto común con el primer cupón + monto, vencimientos y nota de cada expensa).
- [~] Ordenar el front con el mismo vocabulario. ✅ (2026-12-10) Carpetas `views/` + `api/` (ver "Mapa del front"). Falta renombrar funciones y hooks al vocabulario del back (`createRecibo` → vista previa, `useSendRecibo` → registrar pago...): parte B de `docs/Front-cobranza-recibos.md`.
- **TanStack Query** (charlado el 2026-12-10, no ahora): reemplazaría los hooks de datos hechos a mano y el store de expensas (loading/error, cache, volver a pedir, doble clic). Decidirlo junto con la idea de pasar el front a Angular (ahí no se usaría: Angular trae services + HttpClient).
- La API no tiene autenticación (ningún guard).
- **Sacar n8n a su propio módulo** (charlado el 2026-12-08, sin apuro). Hoy la conexión con n8n (`callN8n`) vive dentro de `planilla-pagos.service` y `cobranza/helpers/n8n.ts` mezcla cosas de la planilla con cosas de n8n. **Hacerlo cuando otro módulo necesite n8n**, para no copiar `callN8n`. Cómo quedaría:
  ```
  n8n/                         (apoyo, como mail/ y printer/)
    n8n.service.ts             call(path, body) = hoy callN8n + n8nErrorToException
  cobranza/
    planilla-pagos.service     usa n8nService.call(...); queda solo lo de la planilla
    helpers/planilla.ts        (hoy n8n.ts) buildDeptoKey, pagosToFront
  ```
  Los tests se mueven con cada archivo. El comportamiento no cambia y el front no se toca.
- ✅ (2026-12-10, pasos 1 y 2 del bloque cobranza/recibos) **Revisar el DTO de `POST /cobranza/registrar-pago`** (`CreateReciboDto`, anotado el 2026-12-08, después de los diagramas). Puntos vistos: `anio` es texto con `MinLength(4)` (pasa `"abcd"`; en estado de pagos es un número); `customPeriodo` es opcional aunque `useCustomPeriodo` sea `true`; `meses` se exige también en período personalizado (¿el front lo manda igual?).
  **Decidido el 2026-12-09** (se hace en el bloque de cambios de cobranza/recibos, después del diagrama de recibos): cada módulo su DTO. `recibos/dto/CreateReciboDto` queda con lo que usa el PDF (`id_depto, id_tit, anio, meses, monto, useCustomPeriodo, customPeriodo`) y sin `mensaje` (es del mail; hoy `POST /recibos` lo exige sin usarlo). `cobranza/dto/RegistrarPagoDto extends CreateReciboDto` + `mensaje`. Validaciones: `anio` número, `customPeriodo` obligatorio si `useCustomPeriodo`, `meses` solo si no es período personalizado. Renombrar en `recibos.service`: `create` → **`crearPdf`** (el PDF para ver/descargar, `POST /recibos`) y `createBuffer` → **`adjuntarPdf`** (el mismo PDF en memoria, interno del back, para el mail de cobranza). El canvas `Recibos/Recibo PDF.canvas` ya está dibujado así.
- **Filtro de excepciones global** (charlado el 2026-12-10, sin apuro; hacerlo junto con los errores de expensas). Un `@Catch()` propio en `main.ts` (`app.useGlobalFilters`): 4xx al front tal cual; 5xx → detalle completo al log (método + ruta + stack) y al front un mensaje genérico. Resuelve **S3** (los 502/500 de `callN8n` le pasan al front el texto de Google / n8n). Antes de hacerlo: decidir qué 5xx conviene que el front siga viendo con su motivo (ej. "No se pudo conectar con n8n"). Toca toda la API: ticket o paso aparte. No se usa try/catch en cada método: solo alrededor de lo que puede fallar sin cortar todo (ej. el mail).
- **Errores en expensas** (vistos el 2026-12-08, son anteriores). `sendOneExpensaByEmail` atrapa todo y responde 201 con `success: false`, y está bien porque se usa en bucle para el envío masivo. Pero:
  1. Si la expensa no existe, lanza `throw new Error(...)` fuera del `try` → 500 genérico. Debería ser `NotFoundException` (404).
  2. Sin emails responde `{ success: false, message }` y cuando falla `{ success: false, error }`: dos formas distintas para el front.
  3. `update` convierte cualquier error de Prisma en "Expensa no encontrada" (404), aunque el problema sea otro.
- **Dudas sobre cobranza** (anotadas el 2026-12-08, para ver después):
  1. ✅ (2026-12-10) **¿Por qué estado de pagos "asume" 2026?** Respuesta: el selector de año del front tenía 2026 / 2025 fijos; ahora muestra el año actual y el anterior, y back y front validan 2000–2100 (paso 2 del bloque cobranza/recibos). En el back, el año llega por query (`?anio=`, hoy con `ParseAnioPipe`); el 2026 aparece solo en comentarios y en el diagrama como ejemplo. Por defecto el año sale del mes que propone el recibo (en enero, Diciembre del año anterior).
  2. ✅ (2026-12-10, paso 3 del bloque) `RegistrarPagoResponse`, con `email: { success: boolean; error: string | null }`. **Un solo tipo de `return` en `registrarPago`:** hoy TypeScript ve dos formas (`email.error: string` en el catch y `null` al final). Ver si conviene anotar `email` como `{ success: boolean; error: string | null }` para que quede una sola.
  3. ✅ (2026-12-10, paso 3 del bloque) El mail pasó a `enviarReciboPorMail` (privado); `registrarPago` = PDF → planilla → mail → respuesta. **¿`registrarPago` está muy cargado?** Hoy arma el PDF, busca el titular, registra en la planilla, manda el mail y decide la respuesta. Ver si conviene delegar más (por ejemplo, armar y mandar el mail del recibo en un método aparte).
- ✅ (2026-12-10, paso 3 del bloque cobranza/recibos) **Ordenar la respuesta de `POST /cobranza/registrar-pago`** (charlado el 2026-12-09). Responder **201** cuando el pago quedó y falló el mail **está bien** (lo principal salió; un error haría reintentar y caer en 409). Lo que se cambia:
  1. **`success` de arriba = todo salió bien.** Hoy siempre es `true`. Pasa a ser `success = email.success` (el registro no hace falta contarlo: si falla, se lanza la excepción y no hay 201).
  2. **`registro_pagos` sin `success` ni `error`.** Si el registro falla se corta con excepción, así que en la respuesta siempre salió bien (`error` siempre `null`, y `success: false` solo significa "no se intentó", lo que confunde). Queda `{ meses, valor }` si se registró y **`null`** en período personalizado (no correspondía). Tipo: `RegistroPago = { meses: string[]; valor: string | null } | null`.
  3. **Regla:** un `success` interno solo tiene sentido si esa parte puede fallar sin cortar todo (el mail sí, el registro no).
  4. **Front:** `201 + success: true` → "Recibo enviado y pago registrado"; `201 + success: false` → "Pago registrado, pero no se pudo enviar el mail: <email.error>" (que no invite a reintentar); 4xx/5xx → error, no se hizo nada.

  Toca back (`cobranza.service`), su test y el front.
- **Mensaje de éxito con lo que registró n8n** (anotado el 2026-12-08, para cuando se haga el mensaje de éxito en el front). Cuando registra bien, n8n devuelve `{ registrados: ['ENERO', ...], valor: 'P.T. 8/12' }`, pero hoy `planilla.registrar()` lo descarta. La idea es devolverlo en la respuesta de `POST /cobranza/registrar-pago` y que el front muestre, por ejemplo, "Registrado ENERO, FEBRERO con P.T. 8/12".
