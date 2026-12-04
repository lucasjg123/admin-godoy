import { mesesLista } from '@/types/meses';
import type { SendReciboResponse } from './api/recibo.api';

// Meses pagos en el orden del año (Enero…Diciembre), ignorando claves que no sean meses
export function mesesPagosDe(pagos: Record<string, string>) {
  return mesesLista.filter((mes) => Boolean(pagos[mes]));
}

// Aviso si el pago quedó registrado pero falló el mail (no es error: el pago ya está)
export function avisoEnvio(response: SendReciboResponse) {
  if (response.email && !response.email.success) {
    return `Pago registrado, pero falló el email${
      response.email.error ? `: ${response.email.error}` : ''
    }`;
  }
  return null;
}
