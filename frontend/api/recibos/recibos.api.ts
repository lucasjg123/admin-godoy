import { api } from '@/api/axios';
import { ReciboFormValues } from './recibo.schema';

// Vista previa del recibo (PDF): no registra nada, solo lo arma para ver o descargar
export async function getVistaPrevia(recibo: ReciboFormValues) {
  const { data } = await api.post('/recibos/vista-previa', recibo, {
    responseType: 'blob',
  });

  return data;
}
