import {
  BadGatewayException,
  ConflictException,
  GatewayTimeoutException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { RecibosService } from './recibos.service';
import { CreateReciboDto } from './dto/create-recibo.dto';

const DEPTO = {
  id_depto: 12,
  piso_depto: '3',
  letra_depto: 'B',
  edificios: { id_google_sheet: 'sheet-123' },
};

function n8nResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response;
}

describe('RecibosService (n8n)', () => {
  let service: RecibosService;
  let prisma: any;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    prisma = {
      departamentos: { findUnique: jest.fn().mockResolvedValue(DEPTO) },
      titulares: { findUnique: jest.fn().mockResolvedValue({ id_tit: 1 }) },
    };
    const printer = { bufferPdf: jest.fn().mockResolvedValue(Buffer.from('')) };
    service = new RecibosService(prisma, printer as any, {} as any);
    // el PDF no se prueba acá
    jest.spyOn(service, 'create').mockResolvedValue({} as any);

    fetchMock = jest.fn();
    global.fetch = fetchMock;
    process.env.N8N_BASE_URL = 'http://n8n-test/webhook/cobranza';
    delete process.env.N8N_SHEET_ID_PRUEBA;
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    delete process.env.N8N_SHEET_ID_PRUEBA;
    jest.restoreAllMocks();
  });

  describe('getEstadoPagos', () => {
    it('llama a estado-pagos y devuelve los meses en formato front', async () => {
      fetchMock.mockResolvedValue(
        n8nResponse(200, { anio: 2026, depto: '3 "B"', pagos: { ENERO: 'P.T. 5/1' } }),
      );

      await expect(service.getEstadoPagos(12, 2026)).resolves.toEqual({
        anio: 2026,
        pagos: { Enero: 'P.T. 5/1' },
      });

      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('http://n8n-test/webhook/cobranza/estado-pagos');
      expect(JSON.parse(init.body)).toEqual({
        sheetId: 'sheet-123',
        anio: 2026,
        depto: '3 "B"',
      });
    });

    it('depto inexistente en la base → 404 sin llamar a n8n', async () => {
      prisma.departamentos.findUnique.mockResolvedValue(null);
      await expect(service.getEstadoPagos(99, 2026)).rejects.toThrow(
        new NotFoundException('Departamento no encontrado'),
      );
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('edificio sin planilla → 422 sin llamar a n8n', async () => {
      prisma.departamentos.findUnique.mockResolvedValue({
        ...DEPTO,
        edificios: { id_google_sheet: null },
      });
      await expect(service.getEstadoPagos(12, 2026)).rejects.toBeInstanceOf(
        UnprocessableEntityException,
      );
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('N8N_SHEET_ID_PRUEBA → usa esa planilla en vez de la del edificio', async () => {
      process.env.N8N_SHEET_ID_PRUEBA = 'sheet-copia';
      fetchMock.mockResolvedValue(n8nResponse(200, { pagos: {} }));

      await service.getEstadoPagos(12, 2026);

      const [, init] = fetchMock.mock.calls[0];
      expect(JSON.parse(init.body).sheetId).toBe('sheet-copia');
    });

    it('N8N_SHEET_ID_PRUEBA → sirve aunque el edificio no tenga planilla', async () => {
      process.env.N8N_SHEET_ID_PRUEBA = 'sheet-copia';
      prisma.departamentos.findUnique.mockResolvedValue({
        ...DEPTO,
        edificios: { id_google_sheet: null },
      });
      fetchMock.mockResolvedValue(n8nResponse(200, { pagos: {} }));

      await expect(service.getEstadoPagos(12, 2026)).resolves.toEqual({
        anio: 2026,
        pagos: {},
      });
    });

    it('n8n 404 → NotFoundException con el motivo de n8n', async () => {
      const motivo = 'El depto 3 "B" no está en la planilla de 2026';
      fetchMock.mockResolvedValue(n8nResponse(404, { error: motivo }));
      await expect(service.getEstadoPagos(12, 2026)).rejects.toThrow(
        new NotFoundException(motivo),
      );
    });

    it('n8n caído → 502', async () => {
      fetchMock.mockRejectedValue(new TypeError('fetch failed'));
      await expect(service.getEstadoPagos(12, 2026)).rejects.toThrow(
        new BadGatewayException('No se pudo conectar con n8n'),
      );
    });

    it('n8n no responde a tiempo → 504', async () => {
      const timeout = new Error('timeout');
      timeout.name = 'TimeoutError';
      fetchMock.mockRejectedValue(timeout);
      await expect(service.getEstadoPagos(12, 2026)).rejects.toBeInstanceOf(
        GatewayTimeoutException,
      );
    });
  });

  describe('sendReciboByEmail', () => {
    const dto: CreateReciboDto = {
      id_depto: 12,
      id_tit: 1,
      anio: '2026',
      meses: ['Enero', 'Febrero'],
      mensaje: 'Recibo de expensas',
      monto: 1000,
    };

    it('registra el pago en n8n con todos los meses', async () => {
      fetchMock.mockResolvedValue(
        n8nResponse(200, { registrados: ['ENERO', 'FEBRERO'], valor: 'P.T. 1/1' }),
      );

      await expect(service.sendReciboByEmail(dto)).resolves.toEqual({
        success: true,
        pagoRegistrado: true,
        email: { success: true, error: null },
      });

      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('http://n8n-test/webhook/cobranza/registrar-pago');
      expect(JSON.parse(init.body)).toEqual({
        sheetId: 'sheet-123',
        anio: '2026',
        depto: '3 "B"',
        meses: ['Enero', 'Febrero'],
      });
    });

    it('mes ya pago (n8n 409) → ConflictException con el motivo', async () => {
      const motivo = 'Meses ya registrados: ENERO (P.T. 5/1)';
      fetchMock.mockResolvedValue(n8nResponse(409, { error: motivo }));
      await expect(service.sendReciboByEmail(dto)).rejects.toThrow(
        new ConflictException(motivo),
      );
    });

    it('período personalizado → no llama a n8n', async () => {
      await expect(
        service.sendReciboByEmail({
          ...dto,
          useCustomPeriodo: true,
          customPeriodo: 'Extraordinaria',
        }),
      ).resolves.toMatchObject({ success: true, pagoRegistrado: false });
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });
});
