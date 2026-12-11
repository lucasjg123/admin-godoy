import { getVistaPrevia as getVistaPreviaApi } from './recibos.api';
import { ReciboFormValues } from './recibo.schema';
import { useState } from 'react';

export function useVistaPrevia() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getVistaPrevia = async (recibo: ReciboFormValues) => {
    setLoading(true);
    setError(null);
    try {
      return await getVistaPreviaApi(recibo);
    } catch (err) {
      setError('No se pudo generar la vista previa');
      return null;
    } finally {
      setLoading(false);
    }
  };

  return { getVistaPrevia, loading, error };
}
