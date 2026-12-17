'use client';

import { Card } from '@/components/ui/card';
import Buscador from './components/buscador';
import TablaDeptos from './components/tabla-deptos';
import { useSearchDepartamentos } from '@/api/departamentos/departamentos.hooks';
import { useState } from 'react';
import { Departamento } from '@/api/departamentos/departamento.schema';
import Recibo from './features/recibo/recibo';
import Titulares from './features/titulares/titulares';
import { toast } from 'sonner';

export default function CobranzaView() {
  // busqueda de departamentos
  const { departamentos, search, loading } = useSearchDepartamentos();

  // depto elegido (null = ninguno)
  const [selectedDepto, setSelectedDepto] = useState<Departamento | null>(null);
  // modal abierto (null = ninguno)
  const [modal, setModal] = useState<'recibo' | 'titulares' | null>(null);

  const handleRowClick = (depto: Departamento) => {
    if (!depto.departamentos_titulares[0]?.titulares.email_tit) {
      toast.error('El titular no tiene email');
      return;
    }

    setSelectedDepto(depto);
    setModal('recibo');
  };

  return (
    <Card className='max-w-7xl mx-auto mt-5'>
      <Buscador
        onSearch={search}
        onClickPanel={() => setModal('titulares')}
        titularesDisabled={!selectedDepto}
        dialogOpen={modal !== null}
      />
      <TablaDeptos
        data={departamentos}
        loading={loading}
        selected={selectedDepto}
        onRowClick={handleRowClick}
        onRadioSelect={setSelectedDepto}
      />
      {selectedDepto && (
        <>
          {modal === 'recibo' && (
            <Recibo depto={selectedDepto} onClose={() => setModal(null)} />
          )}
          {modal === 'titulares' && (
            <Titulares depto={selectedDepto} onClose={() => setModal(null)} />
          )}
        </>
      )}
    </Card>
  );
}
