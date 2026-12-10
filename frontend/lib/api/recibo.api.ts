import { ReciboFormValues } from '../schemas/recibo.schema';
import { api } from './axios';

// Meses pagos del depto en el año, con lo escrito en la planilla (ej. { Enero: 'P.T. 5/10' })
export type EstadoPagos = {
  anio: number;
  pagos: Record<string, string>;
};

// Respuesta de POST /cobranza/registrar-pago (los errores llegan como ApiError)
export type SendReciboResponse = {
  success: boolean;
  // registro en la planilla; en período personalizado success = false (no se registra)
  registro_pagos?: {
    success: boolean;
    error: string | null;
    meses?: string[]; // ['Enero', 'Febrero']
    valor?: string | null; // 'P.T. 8/12'
  };
  email?: { success: boolean; error?: string };
};

export async function createRecibo(recibo: ReciboFormValues) {
  const { data } = await api.post('/recibos/vista-previa', recibo, {
    responseType: 'blob',
  });

  return data;
}

// "Enviar recibo": el back arma el recibo, registra el pago en la planilla y lo manda por mail
export async function sendRecibo(recibo: ReciboFormValues) {
  const { data } = await api.post<SendReciboResponse>('/cobranza/registrar-pago', recibo);

  return data;
}

export async function getEstadoPagos(id_depto: number, anio: number) {
  const { data } = await api.get<EstadoPagos>(`/cobranza/estado-pagos/${id_depto}`, {
    params: { anio },
  });

  return data;
}
