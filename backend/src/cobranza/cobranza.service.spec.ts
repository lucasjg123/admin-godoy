import {
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { CobranzaService } from './cobranza.service';
import { RegistrarPagoDto } from './dto/registrar-pago.dto';

// Orquestador "Enviar recibo": recibo PDF → planilla (n8n) → mail.
// Lo de n8n se prueba en planilla-pagos.service.spec.ts.
describe('CobranzaService (orquestador)', () => {
  let service: CobranzaService;
  let recibos: { adjuntarPdf: jest.Mock };
  let planillaPagos: { registrar_pago: jest.Mock; consultar_estado: jest.Mock };
  let orden: string[];
  let prisma: { titulares: { findUnique: jest.Mock } };

  const dto: RegistrarPagoDto = {
    id_depto: 12,
    id_tit: 1,
    anio: 2026,
    meses: ['Enero', 'Febrero'],
    mensaje: 'Recibo de expensas',
    monto: 1000,
  };

  beforeEach(() => {
    orden = [];
    prisma = {
      titulares: {
        findUnique: jest.fn().mockImplementation(() => {
          orden.push('titular');
          return Promise.resolve({ id_tit: 1, email_tit: 'titular@mail.com' });
        }),
      },
    };
    recibos = {
      adjuntarPdf: jest.fn().mockImplementation(() => {
        orden.push('pdf');
        return Promise.resolve(Buffer.from(''));
      }),
    };
    planillaPagos = {
      registrar_pago: jest.fn().mockImplementation(() => {
        orden.push('planilla');
        return Promise.resolve({ meses: ['Enero', 'Febrero'], valor: 'P.T. 8/12' });
      }),
      consultar_estado: jest.fn(),
    };
    service = new CobranzaService(
      prisma as any,
      recibos as any,
      planillaPagos as any,
      {} as any,
    );
  });

  it('arma el recibo y después registra el pago con todos los meses', async () => {
    await expect(service.registrarPago(dto)).resolves.toEqual({
      success: true,
      registro_pagos: { meses: ['Enero', 'Febrero'], valor: 'P.T. 8/12' },
      email: { success: true, error: null },
    });

    expect(orden).toEqual(['pdf', 'titular', 'planilla']);
    expect(planillaPagos.registrar_pago).toHaveBeenCalledWith(12, 2026, ['Enero', 'Febrero']);
  });

  it('si falla el recibo no registra el pago', async () => {
    recibos.adjuntarPdf.mockRejectedValue(new NotFoundException('Titular no encontrado'));

    await expect(service.registrarPago(dto)).rejects.toBeInstanceOf(NotFoundException);
    expect(planillaPagos.registrar_pago).not.toHaveBeenCalled();
  });

  it('error de la planilla (mes ya pago) → se propaga', async () => {
    planillaPagos.registrar_pago.mockRejectedValue(new ConflictException('Meses ya registrados'));

    await expect(service.registrarPago(dto)).rejects.toBeInstanceOf(ConflictException);
  });

  it('período personalizado → no registra el pago', async () => {
    await expect(
      service.registrarPago({
        ...dto,
        useCustomPeriodo: true,
        customPeriodo: 'Extraordinaria',
      }),
    ).resolves.toEqual({
      success: true,
      registro_pagos: null,
      email: { success: true, error: null },
    });
    expect(planillaPagos.registrar_pago).not.toHaveBeenCalled();
  });

  describe('mail', () => {
    // simula el resultado del mail (el sendMail real sigue comentado)
    const mailFalla = () =>
      jest
        .spyOn(service as any, 'enviarReciboPorMail')
        .mockResolvedValue({ success: false, error: 'SMTP caído' });

    it('falla el mail con pago registrado → success false, informa el pago (201, no lanza)', async () => {
      mailFalla();
      await expect(service.registrarPago(dto)).resolves.toEqual({
        success: false,
        registro_pagos: { meses: ['Enero', 'Febrero'], valor: 'P.T. 8/12' },
        email: { success: false, error: 'SMTP caído' },
      });
    });

    it('falla el mail en período personalizado → 500 (el mail era lo único)', async () => {
      mailFalla();
      await expect(
        service.registrarPago({ ...dto, useCustomPeriodo: true, customPeriodo: 'Extra' }),
      ).rejects.toThrow(new InternalServerErrorException('No se pudo enviar el email: SMTP caído'));
    });

    it('si falla la planilla no sigue con el mail', async () => {
      planillaPagos.registrar_pago.mockRejectedValue(new ConflictException('Meses ya registrados'));
      const mail = jest.spyOn(service as any, 'enviarReciboPorMail');

      await expect(service.registrarPago(dto)).rejects.toBeInstanceOf(ConflictException);
      expect(mail).not.toHaveBeenCalled();
    });

    it('le pasa al mail el email del titular', async () => {
      const mail = jest.spyOn(service as any, 'enviarReciboPorMail');
      await service.registrarPago(dto);
      expect(mail).toHaveBeenCalledWith(dto, expect.any(Buffer), 'titular@mail.com');
    });
  });

  describe('titular (se busca antes de registrar)', () => {
    it('no existe → 404 "Titular no encontrado" y no registra el pago', async () => {
      prisma.titulares.findUnique.mockResolvedValue(null);

      await expect(service.registrarPago(dto)).rejects.toThrow(
        new NotFoundException('Titular no encontrado'),
      );
      expect(planillaPagos.registrar_pago).not.toHaveBeenCalled();
    });

    it('falla la base → el error se propaga (500 de Nest) y no registra el pago', async () => {
      const errorDb = new Error('DB caída');
      prisma.titulares.findUnique.mockRejectedValue(errorDb);

      await expect(service.registrarPago(dto)).rejects.toBe(errorDb);
      expect(planillaPagos.registrar_pago).not.toHaveBeenCalled();
    });
  });

  it('estado de pagos → lo pide a la planilla', async () => {
    planillaPagos.consultar_estado.mockResolvedValue({ anio: 2026, pagos: {} });

    await expect(service.getEstadoPagos(12, 2026)).resolves.toEqual({
      anio: 2026,
      pagos: {},
    });
    expect(planillaPagos.consultar_estado).toHaveBeenCalledWith(12, 2026);
  });
});
