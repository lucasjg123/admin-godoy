import { mesesLista } from '@/types/meses';

// Meses pagos en el orden del año (Enero…Diciembre), ignorando claves que no sean meses
export function mesesPagosDe(pagos: Record<string, string>) {
  return mesesLista.filter((mes) => Boolean(pagos[mes]));
}
