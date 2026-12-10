import { buildReciboTemplate } from './recibo.template';
import { ReciboPdfData } from '../types/recibo-pdf';

// La fecha del recibo tiene que ser la del día en que se arma,
// no la del arranque del back.
describe('buildReciboTemplate - fecha', () => {
  const data: ReciboPdfData = {
    anio: '2026',
    meses: ['Enero'],
    monto: 1000,
    depto: { id: 13, piso: 'PB', letra: 'A' },
    edificio: { nombre: 'Ambar' },
    titular: { nombre: 'Juan', apellido: 'Pérez' },
  };

  // junta todo el texto del documento para buscar la fecha
  const textoDe = (nodo: unknown): string => {
    if (typeof nodo === 'string') return nodo;
    if (Array.isArray(nodo)) return nodo.map(textoDe).join('');
    if (nodo && typeof nodo === 'object')
      return textoDe((nodo as { text?: unknown }).text ?? '');
    return '';
  };
  const fechaDe = () =>
    (buildReciboTemplate(data).content as unknown[])
      .map(textoDe)
      .find((t) => t.startsWith('CÓRDOBA'));

  afterEach(() => jest.useRealTimers());

  it('usa la fecha del momento en que se arma el recibo', () => {
    jest.useFakeTimers({ now: new Date(2026, 2, 5, 12) });
    expect(fechaDe()).toBe('CÓRDOBA, 5 DE MARZO DE 2026');

    jest.setSystemTime(new Date(2026, 11, 10, 12));
    expect(fechaDe()).toBe('CÓRDOBA, 10 DE DICIEMBRE DE 2026');
  });
});
