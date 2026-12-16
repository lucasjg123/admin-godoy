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

export default function Home() {
  const { departamentos, search, loading } = useSearchDepartamentos();
  const [selectedDepto, setSelectedDepto] = useState<Departamento | null>(null);
  const [openRecibo, setOpenRecibo] = useState(false);
  const [openPanel, setOpenPanel] = useState(false);
  const dialogOpen = openRecibo || openPanel;

  const handleRowClick = (depto: Departamento) => {
    if (!depto.departamentos_titulares[0]?.titulares.email_tit) {
      toast.error('El titular no tiene email');
      return;
    }

    setSelectedDepto(depto);
    setOpenRecibo(true);
  };  

  return (
    <Card className='max-w-7xl mx-auto mt-5'>
      <Buscador
        onSearch={search}
        onClickPanel={() => setOpenPanel(true)}
        dialogOpen={dialogOpen}
      />
      <TablaDeptos
        data={departamentos}
        loading={loading}
        selected={selectedDepto}
        onRowClick={handleRowClick}
        onRadioSelect={setSelectedDepto}
      />
      {openRecibo && selectedDepto && (
        <Recibo depto={selectedDepto} onClose={() => setOpenRecibo(false)} />
      )}
      {openPanel && selectedDepto && (
        <Titulares depto={selectedDepto} onClose={() => setOpenPanel(false)} />
      )}
    </Card>
  );
}
