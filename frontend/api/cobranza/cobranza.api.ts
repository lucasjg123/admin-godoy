import { api } from '@/api/axios';
import { ReciboFormValues } from '@/api/recibos/recibo.schema';

// Meses pagos del depto en el año, con lo escrito en la planilla (ej. { Enero: 'P.T. 5/10' })
export type EstadoPagos = {
  anio: number;
  pagos: Record<string, string>;
};

// Respuesta de POST /cobranza/registrar-pago (201; los errores llegan como ApiError)
export type RegistrarPagoResponse = {
  success: boolean; // salió todo (= email.success)
  // lo que quedó en la planilla; null en período personalizado (no se registra)
  registro_pagos: {
    meses: string[]; // ['Enero', 'Febrero']
    valor: string | null; // 'P.T. 8/12'
  } | null;
  email: { success: boolean; error: string | null };
};

// "Enviar recibo": el back arma el recibo, registra el pago en la planilla y lo manda por mail
export async function registrarPago(recibo: ReciboFormValues) {
  const { data } = await api.post<RegistrarPagoResponse>('/cobranza/registrar-pago', recibo);

  return data;
}

export async function getEstadoPagos(id_depto: number, anio: number) {
  const { data } = await api.get<EstadoPagos>(`/cobranza/estado-pagos/${id_depto}`, {
    params: { anio },
  });

  return data;
}
