import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import {
  buildDeptoKey,
  mesesToFront,
  n8nErrorToException,
  pagosToFront,
} from './n8n';

describe('buildDeptoKey', () => {
  it('arma la clave de la columna DEPTO', () => {
    expect(buildDeptoKey({ piso_depto: '3', letra_depto: 'B' })).toBe(
      '3 "B"',
    );
  });
});

describe('pagosToFront', () => {
  it('pasa los meses de la planilla al formato del front', () => {
    expect(
      pagosToFront({ ENERO: 'P.T. 5/1', SEPTIEMBRE: 'P.T. 3/9' }),
    ).toEqual({ Enero: 'P.T. 5/1', Septiembre: 'P.T. 3/9' });
  });

  it('ignora claves que no son meses y valores vacíos', () => {
    expect(pagosToFront({ DEPTO: '3 "B"', MARZO: '', ABRIL: 'x' })).toEqual({
      Abril: 'x',
    });
  });

  it('sin pagos devuelve objeto vacío', () => {
    expect(pagosToFront({})).toEqual({});
  });
});

describe('mesesToFront', () => {
  it('pasa los meses al formato del front, en orden de calendario', () => {
    expect(mesesToFront(['MARZO', 'ENERO'])).toEqual(['Enero', 'Marzo']);
  });

  it('ignora lo que no es un mes', () => {
    expect(mesesToFront(['ENERO', 'DEPTO'])).toEqual(['Enero']);
  });
});

describe('n8nErrorToException', () => {
  it.each([
    [400, BadRequestException],
    [404, NotFoundException],
    [409, ConflictException],
    [500, BadGatewayException],
    [502, BadGatewayException],
  ])('status %i → %p con el mensaje de n8n', (status, Exception) => {
    const ex = n8nErrorToException(status, 'motivo puntual');
    expect(ex).toBeInstanceOf(Exception);
    expect(ex.message).toBe('motivo puntual');
  });

  it('sin mensaje usa uno genérico con el status', () => {
    expect(n8nErrorToException(500, null).message).toBe('Error de n8n (500)');
  });
});
