import { z } from 'zod';

// mismos límites que el back (recibos/helpers/anio.ts)
export const ANIO_MIN = 2000;
export const ANIO_MAX = 2100;
const ANIO_INVALIDO = `Año inválido (${ANIO_MIN} a ${ANIO_MAX})`;

export const reciboSchema = z
  .object({
    id_depto: z.number(),
    id_tit: z.number(),
    anio: z.number(ANIO_INVALIDO).int(ANIO_INVALIDO).min(ANIO_MIN, ANIO_INVALIDO).max(ANIO_MAX, ANIO_INVALIDO),
    // obligatorio solo en período normal (ver superRefine)
    meses: z.array(z.string()).optional(),
    mensaje: z
      .string()
      .min(5, 'Escribir cuerpo del correo')
      .max(250, 'Máximo 250 caracteres'),
    monto: z
      .number('Debe ingresar un monto')
      .positive('El monto debe ser mayor a 0'),
    useCustomPeriodo: z.boolean(),
    customPeriodo: z.string().max(100, 'Máximo 100 caracteres').optional(),
  })
  .superRefine((data, ctx) => {
    if (data.useCustomPeriodo) {
      if (!data.customPeriodo?.trim()) {
        ctx.addIssue({
          code: 'custom',
          message: 'Ingresá el período personalizado',
          path: ['customPeriodo'],
        });
      }
    } else if (!data.meses?.length) {
      ctx.addIssue({
        code: 'custom',
        message: 'Seleccioná al menos un mes',
        path: ['meses'],
      });
    }
  });

// edificio
// depto

export type ReciboFormValues = z.infer<typeof reciboSchema>;
