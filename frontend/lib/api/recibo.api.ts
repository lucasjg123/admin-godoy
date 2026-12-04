import { ReciboFormValues } from '../schemas/recibo.schema';
import { api } from './axios';

// Meses pagos del depto en el año, con lo escrito en la planilla (ej. { Enero: 'P.T. 5/10' })
export type EstadoPagos = {
  anio: number;
  pagos: Record<string, string>;
};

// Respuesta de POST /recibos/send (los errores llegan como ApiError)
export type SendReciboResponse = {
  success: boolean;
  pagoRegistrado?: boolean;
  email?: { success: boolean; error?: string };
};

export async function createRecibo(recibo: ReciboFormValues) {
  const { data } = await api.post('/recibos', recibo, {
    responseType: 'blob',
  });

  return data;
}

export async function sendRecibo(recibo: ReciboFormValues) {
  const { data } = await api.post<SendReciboResponse>('/recibos/send', recibo);

  return data;
}

export async function getEstadoPagos(id_depto: number, anio: number) {
  const { data } = await api.get<EstadoPagos>(`/recibos/pagos/${id_depto}`, {
    params: { anio },
  });

  return data;
}
