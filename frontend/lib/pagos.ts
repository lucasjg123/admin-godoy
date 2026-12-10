import { mesesLista } from '@/types/meses';
import type { SendReciboResponse } from './api/recibo.api';

// Meses pagos en el orden del año (Enero…Diciembre), ignorando claves que no sean meses
export function mesesPagosDe(pagos: Record<string, string>) {
  return mesesLista.filter((mes) => Boolean(pagos[mes]));
}

// Mensaje para el usuario después de "Enviar recibo" (respuesta 201).
// Los errores (4xx / 5xx) no llegan acá: los muestra el hook.
// PENDIENTE (2026-12-10): el usuario quiere revisar estos mensajes a futuro.
export function resultadoEnvio(response: SendReciboResponse): {
  tipo: 'ok' | 'aviso';
  texto: string;
} {
  const { registro_pagos: registro, email } = response;
  const pago = registro
    ? `${registro.meses.join(', ')}${registro.valor ? ` con ${registro.valor}` : ''}`
    : '';

  if (!response.success) {
    // el pago ya quedó registrado, solo falló el mail: que no invite a reintentar
    return {
      tipo: 'aviso',
      texto: `Pago registrado (${pago}), pero no se pudo enviar el mail${
        email.error ? `: ${email.error}` : ''
      }. No reintentes: el pago ya quedó.`,
    };
  }
  if (!registro) {
    return {
      tipo: 'ok',
      texto: 'Recibo enviado (período personalizado: no se registra en la planilla)',
    };
  }
  return { tipo: 'ok', texto: `Recibo enviado y pago registrado: ${pago}` };
}
