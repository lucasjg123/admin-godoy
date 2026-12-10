import { BadRequestException } from '@nestjs/common';
import { ParseAnioPipe } from './parse-anio.pipe';

describe('ParseAnioPipe', () => {
  const pipe = new ParseAnioPipe();

  it('año válido → número', () => {
    expect(pipe.transform('2026')).toBe(2026);
    expect(pipe.transform('2000')).toBe(2000);
    expect(pipe.transform('2100')).toBe(2100);
  });

  it.each([
    '1999',
    '2101',
    '0',
    'abcd',
    'Config',
    '2026.5',
    '-2026',
    '',
    undefined,
  ])('año inválido (%p) → 400', (valor) => {
    expect(() => pipe.transform(valor)).toThrow(BadRequestException);
  });
});
