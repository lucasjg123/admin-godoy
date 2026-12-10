import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { RegistrarPagoDto } from './registrar-pago.dto';
import { CreateReciboDto } from 'src/recibos/dto/create-recibo.dto';

// Valida igual que el ValidationPipe de Nest: devuelve los campos con error.
const camposConError = (cls: new () => object, body: object) =>
  validateSync(plainToInstance(cls, body)).map((e) => e.property);

const recibo = {
  id_depto: 13,
  id_tit: 10,
  anio: 2026,
  meses: ['Enero'],
  monto: 1000,
};

describe('DTOs de recibo y registrar-pago', () => {
  it('vista previa (CreateReciboDto) no pide mensaje', () => {
    expect(camposConError(CreateReciboDto, recibo)).toEqual([]);
  });

  it('registrar-pago sin mensaje → error en mensaje', () => {
    expect(camposConError(RegistrarPagoDto, recibo)).toEqual(['mensaje']);
  });

  it('registrar-pago con mensaje corto → error en mensaje', () => {
    expect(
      camposConError(RegistrarPagoDto, { ...recibo, mensaje: 'Hola' }),
    ).toEqual(['mensaje']);
  });

  it('registrar-pago completo → OK y hereda las validaciones del recibo', () => {
    const body = { ...recibo, mensaje: 'Te envío el recibo' };
    expect(camposConError(RegistrarPagoDto, body)).toEqual([]);
    expect(
      camposConError(RegistrarPagoDto, { ...body, meses: ['Eneroo'] }),
    ).toEqual(['meses']);
  });

  describe('anio', () => {
    it.each([['2026'], ['abcd'], [1999], [2101], [2026.5]])(
      '%p → error',
      (anio) => {
        expect(camposConError(CreateReciboDto, { ...recibo, anio })).toEqual([
          'anio',
        ]);
      },
    );

    it('límites 2000 y 2100 → OK', () => {
      expect(
        camposConError(CreateReciboDto, { ...recibo, anio: 2000 }),
      ).toEqual([]);
      expect(
        camposConError(CreateReciboDto, { ...recibo, anio: 2100 }),
      ).toEqual([]);
    });
  });

  describe('período normal', () => {
    it('meses repetidos → error "Hay meses repetidos"', () => {
      const errores = validateSync(
        plainToInstance(CreateReciboDto, {
          ...recibo,
          meses: ['Enero', 'Enero'],
        }),
      );
      expect(errores.map((e) => e.property)).toEqual(['meses']);
      expect(Object.values(errores[0].constraints ?? {})).toContain(
        'Hay meses repetidos',
      );
    });

    it('sin meses o con lista vacía → error en meses', () => {
      const { meses, ...sinMeses } = recibo;
      expect(camposConError(CreateReciboDto, sinMeses)).toEqual(['meses']);
      expect(camposConError(CreateReciboDto, { ...recibo, meses: [] })).toEqual(
        ['meses'],
      );
    });

    it('no exige customPeriodo', () => {
      expect(
        camposConError(CreateReciboDto, { ...recibo, useCustomPeriodo: false }),
      ).toEqual([]);
    });
  });

  describe('período personalizado', () => {
    const custom = {
      ...recibo,
      useCustomPeriodo: true,
      customPeriodo: 'Extraordinaria',
    };

    it('con customPeriodo → OK, sin meses o con meses inválidos', () => {
      const { meses, ...sinMeses } = custom;
      expect(camposConError(CreateReciboDto, custom)).toEqual([]);
      expect(camposConError(CreateReciboDto, sinMeses)).toEqual([]);
      expect(
        camposConError(CreateReciboDto, { ...custom, meses: ['Eneroo'] }),
      ).toEqual([]);
    });

    it.each([[undefined], [''], ['   ']])(
      'customPeriodo %p → error',
      (customPeriodo) => {
        const errores = validateSync(
          plainToInstance(CreateReciboDto, { ...custom, customPeriodo }),
        );
        expect(errores.map((e) => e.property)).toEqual(['customPeriodo']);
        expect(Object.values(errores[0].constraints ?? {})).toContain(
          'customPeriodo es obligatorio en período personalizado',
        );
      },
    );
  });

  describe('largos máximos', () => {
    const custom = { ...recibo, useCustomPeriodo: true };

    it('customPeriodo: 100 OK, 101 → error', () => {
      expect(
        camposConError(CreateReciboDto, {
          ...custom,
          customPeriodo: 'x'.repeat(100),
        }),
      ).toEqual([]);
      expect(
        camposConError(CreateReciboDto, {
          ...custom,
          customPeriodo: 'x'.repeat(101),
        }),
      ).toEqual(['customPeriodo']);
    });

    it('mensaje: 250 OK, 251 → error', () => {
      expect(
        camposConError(RegistrarPagoDto, {
          ...recibo,
          mensaje: 'x'.repeat(250),
        }),
      ).toEqual([]);
      expect(
        camposConError(RegistrarPagoDto, {
          ...recibo,
          mensaje: 'x'.repeat(251),
        }),
      ).toEqual(['mensaje']);
    });
  });
});
