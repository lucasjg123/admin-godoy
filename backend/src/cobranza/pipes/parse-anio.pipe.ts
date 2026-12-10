import { BadRequestException, PipeTransform } from '@nestjs/common';
import { ANIO_INVALIDO, ANIO_MAX, ANIO_MIN } from 'src/recibos/helpers/anio';

// Año de la query (?anio=2026) → número entre ANIO_MIN y ANIO_MAX; si no, 400.
// Evita usar cualquier texto como nombre de pestaña de la planilla.
export class ParseAnioPipe implements PipeTransform<unknown, number> {
  transform(value: unknown): number {
    const anio =
      typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN;
    if (!(anio >= ANIO_MIN && anio <= ANIO_MAX)) {
      throw new BadRequestException(ANIO_INVALIDO);
    }
    return anio;
  }
}
