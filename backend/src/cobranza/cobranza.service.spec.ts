import { ConflictException, NotFoundException } from '@nestjs/common';
import { CobranzaService } from './cobranza.service';
import { CreateReciboDto } from 'src/recibos/dto/create-recibo.dto';

// Orquestador "Enviar recibo": recibo PDF → planilla (n8n) → mail.
// Lo de n8n se prueba en planilla-pagos.service.spec.ts.
describe('CobranzaService (orquestador)', () => {
  let service: CobranzaService;
  let recibos: { createBuffer: jest.Mock };
  let planilla: { registrar: jest.Mock; consultarEstado: jest.Mock };
  let orden: string[];

  const dto: CreateReciboDto = {
    id_depto: 12,
    id_tit: 1,
    anio: '2026',
    meses: ['Enero', 'Febrero'],
    mensaje: 'Recibo de expensas',
    monto: 1000,
  };

  beforeEach(() => {
    orden = [];
    const prisma = {
      titulares: { findUnique: jest.fn().mockResolvedValue({ id_tit: 1 }) },
    };
    recibos = {
      createBuffer: jest.fn().mockImplementation(() => {
        orden.push('pdf');
        return Promise.resolve(Buffer.from(''));
      }),
    };
    planilla = {
      registrar: jest.fn().mockImplementation(() => {
        orden.push('planilla');
        return Promise.resolve();
      }),
      consultarEstado: jest.fn(),
    };
    service = new CobranzaService(
      prisma as any,
      recibos as any,
      planilla as any,
      {} as any,
    );
  });

  it('arma el recibo y después registra el pago con todos los meses', async () => {
    await expect(service.registrarPago(dto)).resolves.toEqual({
      success: true,
      pagoRegistrado: true,
      email: { success: true, error: null },
    });

    expect(orden).toEqual(['pdf', 'planilla']);
    expect(planilla.registrar).toHaveBeenCalledWith(12, '2026', ['Enero', 'Febrero']);
  });

  it('si falla el recibo no registra el pago', async () => {
    recibos.createBuffer.mockRejectedValue(new NotFoundException('Titular no encontrado'));

    await expect(service.registrarPago(dto)).rejects.toBeInstanceOf(NotFoundException);
    expect(planilla.registrar).not.toHaveBeenCalled();
  });

  it('error de la planilla (mes ya pago) → se propaga', async () => {
    planilla.registrar.mockRejectedValue(new ConflictException('Meses ya registrados'));

    await expect(service.registrarPago(dto)).rejects.toBeInstanceOf(ConflictException);
  });

  it('período personalizado → no registra el pago', async () => {
    await expect(
      service.registrarPago({
        ...dto,
        useCustomPeriodo: true,
        customPeriodo: 'Extraordinaria',
      }),
    ).resolves.toMatchObject({ success: true, pagoRegistrado: false });
    expect(planilla.registrar).not.toHaveBeenCalled();
  });

  it('estado de pagos → lo pide a la planilla', async () => {
    planilla.consultarEstado.mockResolvedValue({ anio: 2026, pagos: {} });

    await expect(service.getEstadoPagos(12, 2026)).resolves.toEqual({
      anio: 2026,
      pagos: {},
    });
    expect(planilla.consultarEstado).toHaveBeenCalledWith(12, 2026);
  });
});
