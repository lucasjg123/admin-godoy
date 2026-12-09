import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import type { departamentos } from '@prisma/client';
import { MESES } from 'src/recibos/helpers/meses';

// Clave del depto en la columna DEPTO de la planilla, ej: 3 "B"
export function buildDeptoKey(
  depto: Pick<departamentos, 'piso_depto' | 'letra_depto'>,
): string {
  return `${depto.piso_depto} "${depto.letra_depto}"`;
}

// n8n devuelve los meses como en la planilla (ENERO); el front usa Enero
export function pagosToFront(
  pagos: Record<string, string>,
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const mes of MESES) {
    const valor = pagos[mes.toUpperCase()];
    if (valor) result[mes] = valor;
  }
  return result;
}

// n8n devuelve los meses registrados como en la planilla (ENERO); el front usa Enero.
// Quedan en orden de calendario.
export function mesesToFront(meses: string[]): string[] {
  return MESES.filter((mes) => meses.includes(mes.toUpperCase()));
}

// Traduce el error de n8n ({ error: '...' }) a la excepción de Nest equivalente,
// manteniendo el motivo puntual para mostrarlo en el front
export function n8nErrorToException(
  status: number,
  message?: string | null,
): HttpException {
  const msg = message || `Error de n8n (${status})`;
  switch (status) {
    case 400:
      return new BadRequestException(msg);
    case 404:
      return new NotFoundException(msg);
    case 409:
      return new ConflictException(msg);
    default:
      return new BadGatewayException(msg);
  }
}
