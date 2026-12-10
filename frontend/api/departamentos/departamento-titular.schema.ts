import { titularSchema } from '@/api/titulares/titular.schema';
import z from 'zod';

export const departamentoTitularSchema = z.object({
  titulares: titularSchema,
});

export type DepartamentoTitular = z.infer<typeof departamentoTitularSchema>;
