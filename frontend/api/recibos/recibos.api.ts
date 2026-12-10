import { api } from '@/api/axios';
import { ReciboFormValues } from './recibo.schema';

export async function createRecibo(recibo: ReciboFormValues) {
  const { data } = await api.post('/recibos/vista-previa', recibo, {
    responseType: 'blob',
  });

  return data;
}
