import {
  createRecibo,
  getEstadoPagos,
  sendRecibo,
} from '@/lib/api/recibo.api';
import { getErrorMessage } from '@/lib/api/api-error';
import { mesesPagosDe } from '@/lib/pagos';
import { ReciboFormValues } from '@/lib/schemas/recibo.schema';
import { useCallback, useEffect, useMemo, useState } from 'react';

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

export function useSendRecibo() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 201 con success = false (pago registrado, falló el mail) → lo avisa quien llama (ver resultadoEnvio)
  const send = async (recibo: ReciboFormValues) => {
    setLoading(true);
    setError(null);
    try {
      return await sendRecibo(recibo);
    } catch (err) {
      // 400 / 404 / 409 (ya pago) / 502 / 504 → el motivo que manda el back
      setError(getErrorMessage(err, 'No se pudo enviar el recibo'));
      return null;
    } finally {
      setLoading(false);
    }
  };

  return { sendRecibo: send, loading, error };
}

// Meses ya pagos del depto en el año (según la planilla, vía back → n8n)
export function useEstadoPagos(id_depto: number, anio: number) {
  const [pagos, setPagos] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    // si cambia el año antes de que llegue la respuesta, se descarta la vieja
    let vigente = true;
    setLoading(true);
    setError(null);
    setPagos({});

    getEstadoPagos(id_depto, anio)
      .then((data) => {
        if (vigente) setPagos(data.pagos ?? {});
      })
      .catch((err) => {
        if (vigente) setError(getErrorMessage(err, 'No se pudo consultar los pagos'));
      })
      .finally(() => {
        if (vigente) setLoading(false);
      });

    return () => {
      vigente = false;
    };
  }, [id_depto, anio, version]);

  const refetch = useCallback(() => setVersion((v) => v + 1), []);
  const mesesPagos = useMemo(() => mesesPagosDe(pagos), [pagos]);

  return { pagos, mesesPagos, loading, error, refetch };
}
