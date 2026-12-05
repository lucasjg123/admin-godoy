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
  POST /recibos                         PDF (vista previa / descarga)
  recibos.service                       create() = PDF, createBuffer() = PDF en memoria para el mail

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

## Reglas de diseño (afirmadas)

- **El controller delega, el service hace.** El controller solo recibe HTTP (params, body, pipes) y llama al service.
- **Un módulo = un concepto del negocio.** Si un service hace varias cosas distintas (PDF + n8n + mail), se separa.
- **Cobranza usa a recibos, nunca al revés.** Recibos no sabe nada de n8n ni de la planilla.
- **Lo externo va en su propio service** (n8n, mail, PDF), así se encuentra rápido y se prueba aparte.
- El front **nunca** llama directo a n8n: todo pasa por el back.

## Comandos

- Back (build + tests): `docker compose -f docker-compose-dev.yml exec backend sh -c "npm run build && npx jest"`
- Front (tipos + tests): `docker compose -f docker-compose-dev.yml exec frontend npm run check`

## Cuidados

- ⚠️ **Las planillas de Google son producción** (pagos reales). Nunca borrar ni sobreescribir datos de deptos reales. Las pruebas de escritura van contra la copia "Ambar - PRUEBA" (`N8N_SHEET_ID_PRUEBA` en `backend/.env`).
- `docs/` está ignorado por git: ahí quedan los planes y el workflow de n8n, solo locales.

## Cómo trabajamos

- El objetivo no es solo que funcione: el usuario quiere **entender por qué y cómo** se hacen las cosas en su sistema. Explicar el porqué, corto y sobre el código real.
- El usuario arma su mapa en Obsidian (canvas). Se le proponen los nodos y él los dibuja.
- Lo que se aprende o se decide sobre el sistema (vocabulario, estructura, reglas) se anota en este archivo.

## Pendientes estructurales

- **Importar expensas:** `parse` es tedioso para revisar cómo se leyó el PDF → mejorar. Revisar también qué toca `importar/edificio` (gasto común con el primer cupón + monto, vencimientos y nota de cada expensa).
- Ordenar el front con el mismo vocabulario (ver `docs/Reorganizar-front.md`).
- La API no tiene autenticación (ningún guard).
