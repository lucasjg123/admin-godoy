import { zodResolver } from '@hookform/resolvers/zod';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Departamento } from '@/api/departamentos/departamento.schema';
import { useForm, FormProvider } from 'react-hook-form';
import ReciboFooter from './recibo-footer';
import ReciboContent from './recibo-content';
import { ReciboFormValues, reciboSchema } from '@/api/recibos/recibo.schema';
import { periodoPorDefecto } from '@/views/cobranza/periodo';
import { useVistaPrevia } from '@/api/recibos/recibos.hooks';
import { useRegistrarPago } from '@/api/cobranza/cobranza.hooks';
import { useToastError } from '@/hooks/use-toast-error';
import { toast } from 'sonner';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { resultadoEnvio } from '@/views/cobranza/resultado-envio';

type ReciboProps = {
  depto: Departamento;
  onClose: () => void;
};

const Recibo = ({ depto, onClose }: ReciboProps) => {
  const [reciboData, setReciboData] = useState<ReciboFormValues | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const titular = depto.departamentos_titulares[0].titulares;
  const now = new Date();
  const hour = now.getHours();
  // mes y año por defecto (en enero, el mes anterior es Diciembre del año pasado)
  const { mes: defaultMonth, anio: defaultAnio } = periodoPorDefecto(now, depto.id_edif);
  const saludo = hour < 12 ? 'Buenos días' : 'Buenas tardes';

  const methods = useForm<ReciboFormValues>({
    resolver: zodResolver(reciboSchema),
    defaultValues: {
      id_depto: depto.id_depto,
      id_tit: titular.id_tit,
      anio: defaultAnio,
      meses: [defaultMonth],
      mensaje: `${saludo} ${titular.nom_tit}, ¿cómo estás?. Te envío el recibo de pago.\nMuchas gracias! Saludos!!`,
      useCustomPeriodo: false,
      customPeriodo: '',
    },
    mode: 'onBlur', // o onBlur al salir
  });
  const { getVistaPrevia, loading, error } = useVistaPrevia();
  const {
    registrarPago,
    loading: registrarLoading,
    error: registrarError,
  } = useRegistrarPago();
  useToastError(error ?? registrarError);

  const onSubmit = async (data: ReciboFormValues) => {
    const pdf = await getVistaPrevia(data);

    if (!pdf) return;
    toast.success('Vista previa generada');

    const url = window.URL.createObjectURL(pdf);
    window.open(url, '_blank');

    setReciboData(data);
    setConfirmOpen(true);

    // onClose();
    // methods.reset();
  };

  const handleSend = async () => {
    if (!reciboData) return;
    const response = await registrarPago(reciboData);

    // null = error (4xx / 5xx): ya se muestra vía useToastError.
    // success = false NO es error: el pago quedó y falló el mail (ver resultadoEnvio).
    if (!response) return;

    const { tipo, texto } = resultadoEnvio(response);
    if (tipo === 'aviso') {
      toast.warning(texto);
    } else {
      toast.success(`✅ ${texto}`);
    }
    setConfirmOpen(false);
    onClose(); // cierra el dialog principal
  };

  return (
    <>
      <Dialog open={true} onOpenChange={onClose}>
        <DialogContent className='sm:max-w-3xl'>
          <FormProvider {...methods}>
            <form onSubmit={methods.handleSubmit(onSubmit)}>
              <DialogHeader>
                <DialogTitle>
                  RECIBO: {depto.edificios.nom_edif.toUpperCase()}{' '}
                  {depto.piso_depto} {depto.letra_depto}
                </DialogTitle>
                <DialogDescription />
              </DialogHeader>

              <ReciboContent                
                depto={depto}
              />

              <ReciboFooter />
            </form>
          </FormProvider>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title='¿Enviar el recibo por mail y registrar el pago?'
        confirmText='Enviar'
        onConfirm={handleSend}
      />
    </>
  );
};

export default Recibo;
