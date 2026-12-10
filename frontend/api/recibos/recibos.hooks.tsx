import { createRecibo } from './recibos.api';
import { ReciboFormValues } from './recibo.schema';
import { useState } from 'react';

export function useCreateRecibo() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async (recibo: ReciboFormValues) => {
    setLoading(true);
    setError(null);
    try {
      return await createRecibo(recibo);
    } catch (err) {
      setError('Error al generar recibo');
      return null;
    } finally {
      setLoading(false);
    }
  };

  return { create, loading, error };
}
