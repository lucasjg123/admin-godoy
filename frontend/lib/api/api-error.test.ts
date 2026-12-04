import { describe, expect, it } from 'vitest';
import { getErrorMessage } from './api-error';

describe('getErrorMessage', () => {
  it('ApiError con texto → el texto', () => {
    const err = { message: 'Meses ya registrados: ENERO (P.T. 3/2)', status: 409 };
    expect(getErrorMessage(err)).toBe('Meses ya registrados: ENERO (P.T. 3/2)');
  });

  it('ApiError con lista (400 del DTO) → une los mensajes', () => {
    const err = { message: ['meses inválido', 'anio requerido'], status: 400 };
    expect(getErrorMessage(err)).toBe('meses inválido, anio requerido');
  });

  it('ApiError con mensaje vacío → texto por defecto', () => {
    expect(getErrorMessage({ message: '', status: 500 }, 'Falló')).toBe('Falló');
  });

  it('Error común → su message', () => {
    expect(getErrorMessage(new Error('boom'))).toBe('boom');
  });

  it('cualquier otra cosa → texto por defecto', () => {
    expect(getErrorMessage('raro')).toBe('Error desconocido');
    expect(getErrorMessage(null, 'Falló')).toBe('Falló');
  });
});
