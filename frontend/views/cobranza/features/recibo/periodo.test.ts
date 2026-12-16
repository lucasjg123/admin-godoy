import { describe, expect, it } from 'vitest';
import { periodoPorDefecto } from './periodo';

describe('periodoPorDefecto', () => {
  it('edificio común → mes anterior del mismo año', () => {
    expect(periodoPorDefecto(new Date(2026, 11, 10), 2)).toEqual({ mes: 'Noviembre', anio: 2026 });
  });

  it('edificio común en enero → Diciembre del año anterior', () => {
    expect(periodoPorDefecto(new Date(2027, 0, 5), 2)).toEqual({ mes: 'Diciembre', anio: 2026 });
  });

  it('edificios 5 y 6 → mes en curso (también en enero)', () => {
    expect(periodoPorDefecto(new Date(2026, 11, 10), 5)).toEqual({ mes: 'Diciembre', anio: 2026 });
    expect(periodoPorDefecto(new Date(2027, 0, 5), 6)).toEqual({ mes: 'Enero', anio: 2027 });
  });

  it('día 31 no salta de mes (31 de marzo → Febrero)', () => {
    expect(periodoPorDefecto(new Date(2026, 2, 31), 2)).toEqual({ mes: 'Febrero', anio: 2026 });
  });
});
