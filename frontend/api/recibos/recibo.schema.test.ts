import { describe, expect, it } from 'vitest';
import { reciboSchema } from './recibo.schema';

// campos con error según el schema del formulario del recibo
const camposConError = (data: object) => {
  const r = reciboSchema.safeParse(data);
  return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
};

const recibo = {
  id_depto: 13,
  id_tit: 10,
  anio: 2026,
  meses: ['Enero'],
  mensaje: 'Te envío el recibo',
  monto: 1000,
  useCustomPeriodo: false,
  customPeriodo: '',
};

describe('reciboSchema', () => {
  it('recibo normal completo → OK', () => {
    expect(camposConError(recibo)).toEqual([]);
  });

  it.each([['2026'], [1999], [2101], [2026.5], [NaN]])('anio %p → error', (anio) => {
    expect(camposConError({ ...recibo, anio })).toEqual(['anio']);
  });

  it('período normal sin meses → error en meses', () => {
    expect(camposConError({ ...recibo, meses: [] })).toEqual(['meses']);
  });

  it('período personalizado sin meses → OK', () => {
    expect(
      camposConError({ ...recibo, meses: [], useCustomPeriodo: true, customPeriodo: 'Extra' }),
    ).toEqual([]);
  });

  it('período personalizado vacío o con espacios → error en customPeriodo', () => {
    expect(camposConError({ ...recibo, useCustomPeriodo: true, customPeriodo: '  ' })).toEqual([
      'customPeriodo',
    ]);
  });

  it('largos máximos: customPeriodo 100 y mensaje 250', () => {
    const custom = { ...recibo, useCustomPeriodo: true };
    expect(camposConError({ ...custom, customPeriodo: 'x'.repeat(100) })).toEqual([]);
    expect(camposConError({ ...custom, customPeriodo: 'x'.repeat(101) })).toEqual(['customPeriodo']);
    expect(camposConError({ ...recibo, mensaje: 'x'.repeat(250) })).toEqual([]);
    expect(camposConError({ ...recibo, mensaje: 'x'.repeat(251) })).toEqual(['mensaje']);
  });
});
