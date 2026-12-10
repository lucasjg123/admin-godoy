import {
  BadGatewayException,
  GatewayTimeoutException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  buildDeptoKey,
  mesesToFront,
  n8nErrorToException,
  pagosToFront,
} from './helpers/n8n';

const N8N_TIMEOUT_MS = 10_000;

// Planilla de pagos (Google Sheets, una por edificio) a través de n8n.
// Es el único lugar del back que habla con n8n.
@Injectable()
export class PlanillaPagosService {
  constructor(private prisma: PrismaService) {}

  // Meses pagos del depto según la planilla: { anio, pagos: { Enero: 'P.T. 5/10' } }
  async consultar_estado(id_depto: number, anio: number) {
    const { depto, sheetId } = await this.getDeptoConSheet(id_depto);

    const res = await this.callN8n<{ pagos?: Record<string, string> }>(
      'estado-pagos',
      { sheetId, anio, depto: buildDeptoKey(depto) },
    );

    return { anio, pagos: pagosToFront(res?.pagos ?? {}) };
  }

  // Escribe P.T. d/M en los meses. n8n valida antes: si algún mes ya está pago → 409 y no escribe.
  // Devuelve lo que quedó escrito: { meses: ['Enero'], valor: 'P.T. 8/12' }
  async registrar_pago(id_depto: number, anio: number, meses: string[]) {
    const { depto, sheetId } = await this.getDeptoConSheet(id_depto);
    const res = await this.callN8n<{ registrados?: string[]; valor?: string }>(
      'registrar-pago',
      { sheetId, anio, depto: buildDeptoKey(depto), meses },
    );
    return {
      meses: mesesToFront(res?.registrados ?? []),
      valor: res?.valor ?? null,
    };
  }

  // buscamos el sheetId del edificio
  private async getDeptoConSheet(id_depto: number) {
    const depto = await this.prisma.departamentos.findUnique({
      where: { id_depto },
      include: { edificios: true },
    });
    if (!depto) throw new NotFoundException('Departamento no encontrado');

    // Solo para pruebas: N8N_SHEET_ID_PRUEBA reemplaza la planilla de TODOS los
    // edificios (ej. una copia), para no escribir en las planillas reales.
    const sheetIdPrueba = process.env.N8N_SHEET_ID_PRUEBA;
    if (sheetIdPrueba) {
      console.warn(`N8N_SHEET_ID_PRUEBA activo: se usa la planilla ${sheetIdPrueba}`);
    }
    const sheetId = sheetIdPrueba || depto.edificios?.id_google_sheet;
    if (!sheetId) {
      throw new UnprocessableEntityException(
        'El edificio no tiene configurado id_google_sheet',
      );
    }
    return { depto, sheetId };
  }

  // POST a un webhook de n8n (cobranza/<path>). n8n responde { error } si falla.
  private async callN8n<T = unknown>(path: string, payload: object): Promise<T> {
    const baseUrl =
      process.env.N8N_BASE_URL ?? 'http://n8n:5678/webhook/cobranza';

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(N8N_TIMEOUT_MS),
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'TimeoutError') {
        throw new GatewayTimeoutException('n8n no respondió a tiempo');
      }
      console.error(`Error al conectar con n8n (${path}):`, error);
      throw new BadGatewayException('No se pudo conectar con n8n');
    }

    // traducimos el msj q nos da n8n
    const body = (await response.json().catch(() => null)) as
      | (T & { error?: string })
      | null;

    // aca distinguimos si fue msj de error o exito
    if (!response.ok) {
      console.error(`n8n ${path} respondió ${response.status}:`, body);
      throw n8nErrorToException(response.status, body?.error);
    }
    return body as T;
  }
}
