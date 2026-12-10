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
  anio: '2026',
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
});
