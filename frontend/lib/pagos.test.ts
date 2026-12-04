import { describe, expect, it } from 'vitest';
import { avisoEnvio, mesesPagosDe } from './pagos';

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

describe('avisoEnvio', () => {
  it('todo OK → sin aviso', () => {
    expect(avisoEnvio({ success: true, email: { success: true } })).toBeNull();
  });

  it('sin datos del mail → sin aviso', () => {
    expect(avisoEnvio({ success: true })).toBeNull();
  });

  it('falló el mail → aviso con el motivo', () => {
    expect(
      avisoEnvio({ success: true, email: { success: false, error: 'SMTP caído' } })
    ).toBe('Pago registrado, pero falló el email: SMTP caído');
  });

  it('falló el mail sin motivo → aviso sin motivo', () => {
    expect(avisoEnvio({ success: true, email: { success: false } })).toBe(
      'Pago registrado, pero falló el email'
    );
  });
});
