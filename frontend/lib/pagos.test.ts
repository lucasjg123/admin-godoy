import { describe, expect, it } from 'vitest';
import { mesesPagosDe, resultadoEnvio } from './pagos';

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

describe('resultadoEnvio', () => {
  const registro = { meses: ['Enero', 'Febrero'], valor: 'P.T. 8/12' };

  it('todo OK con pago registrado → ok con meses y valor', () => {
    expect(
      resultadoEnvio({
        success: true,
        registro_pagos: registro,
        email: { success: true, error: null },
      })
    ).toEqual({
      tipo: 'ok',
      texto: 'Recibo enviado y pago registrado: Enero, Febrero con P.T. 8/12',
    });
  });

  it('período personalizado (sin registro) → ok, avisa que no se registra', () => {
    expect(
      resultadoEnvio({
        success: true,
        registro_pagos: null,
        email: { success: true, error: null },
      })
    ).toEqual({
      tipo: 'ok',
      texto: 'Recibo enviado (período personalizado: no se registra en la planilla)',
    });
  });

  it('falló el mail → aviso con el pago y el motivo, sin invitar a reintentar', () => {
    expect(
      resultadoEnvio({
        success: false,
        registro_pagos: registro,
        email: { success: false, error: 'SMTP caído' },
      })
    ).toEqual({
      tipo: 'aviso',
      texto:
        'Pago registrado (Enero, Febrero con P.T. 8/12), pero no se pudo enviar el mail: SMTP caído. No reintentes: el pago ya quedó.',
    });
  });

  it('falló el mail sin motivo → aviso sin motivo', () => {
    expect(
      resultadoEnvio({
        success: false,
        registro_pagos: { meses: ['Enero'], valor: null },
        email: { success: false, error: null },
      }).texto
    ).toBe('Pago registrado (Enero), pero no se pudo enviar el mail. No reintentes: el pago ya quedó.');
  });
});
