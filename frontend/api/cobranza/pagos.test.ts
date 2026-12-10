import { describe, expect, it } from 'vitest';
import { mesesPagosDe } from './pagos';

describe('mesesPagosDe', () => {
  it('devuelve los meses en orden del año', () => {
    const pagos = { Marzo: 'P.T. 2/4', Enero: 'P.T. 3/2' };
    expect(mesesPagosDe(pagos)).toEqual(['Enero', 'Marzo']);
  });

  it('sin pagos → lista vacía', () => {
    expect(mesesPagosDe({})).toEqual([]);
  });

  it('ignora claves que no son meses y valores vacíos', () => {
    expect(mesesPagosDe({ ENERO: 'x', Febrero: '', Abril: 'P.T. 1/5' })).toEqual(['Abril']);
  });
});
