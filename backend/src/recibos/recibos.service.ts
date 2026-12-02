import {
  BadGatewayException,
  GatewayTimeoutException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { CreateReciboDto } from './dto/create-recibo.dto';
import { MailService } from 'src/mail/mail.service';
import { PrinterService } from 'src/printer/printer.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { buildReciboTemplate } from './template/recibo.template';
import { mapToReciboPdfData } from './helpers/map-recibo';
import {
  buildDeptoKey,
  n8nErrorToException,
  pagosToFront,
} from './helpers/n8n';

const N8N_TIMEOUT_MS = 10_000;

@Injectable()
export class RecibosService {
  constructor(
    private prisma: PrismaService,
    private readonly printer: PrinterService,
    private readonly mailService: MailService,
  ) {}

  // devuelve un recibo pdf
  async create(dto: CreateReciboDto): Promise<PDFKit.PDFDocument> {
    //---- Buscamos info necesaria para complementar recibo en base a las ids
    const depto = await this.prisma.departamentos.findUnique({
      where: { id_depto: dto.id_depto },
      include: {
        edificios: true,
      },
    });
    if (!depto) throw new NotFoundException('Departamento no encontrado');

    const edificio = depto?.edificios;

    const titular = await this.prisma.titulares.findUnique({
      where: { id_tit: dto.id_tit },
    });

    if (!titular) throw new NotFoundException('Titular no encontrado');
    //----

    // creo un objeto normalizado con datos para mandar a la template
    const data = mapToReciboPdfData(dto, edificio, depto, titular);
    // crea la template para crear  el pdf
    const docDefinition = buildReciboTemplate(data);
    return this.printer.createPdf(docDefinition);
  }

  // Meses pagos del depto según la planilla del edificio: { anio, pagos: { Enero: 'P.T. 5/10' } }
  async getEstadoPagos(id_depto: number, anio: number) {
    const { depto, sheetId } = await this.getDeptoConSheet(id_depto);

    const res = await this.callN8n<{ pagos?: Record<string, string> }>(
      'estado-pagos',
      { sheetId, anio, depto: buildDeptoKey(depto) },
    );

    return { anio, pagos: pagosToFront(res?.pagos ?? {}) };
  }

  // Errores de n8n (mes ya pago, depto no encontrado, n8n caído...) se tiran como
  // excepciones HTTP con el motivo puntual. Si el pago quedó registrado y solo falla
  // el mail → 200 con email.success = false.
  async sendReciboByEmail(dto: CreateReciboDto) {
    const recibo = await this.create(dto);
    const pdfBuffer = await this.printer.bufferPdf(recibo);

    const titular = await this.prisma.titulares.findUnique({
      where: { id_tit: dto.id_tit },
    });

    // período personalizado: no corresponde a meses de la planilla → solo mail
    const pagoRegistrado = !dto.useCustomPeriodo;
    if (pagoRegistrado) {
      await this.registrarPago(dto);
    }

    try {
      // await this.mailService.sendMail({
      //   to: titular?.email_tit ?? 'lucas9godoy@gmail.com',
      //   subject: 'Recibo de pago expensas',
      //   text: `${dto.mensaje}`,
      //   attachments: [
      //     {
      //       filename: `recibo_de_pago.pdf`,
      //       content: pdfBuffer,
      //       contentType: 'application/pdf',
      //     },
      //   ],
      // });
    } catch (error) {
      const emailError =
        error instanceof Error ? error.message : 'Error desconocido al enviar email';
      console.error('Error al enviar email:', emailError);

      // sin pago registrado, el mail era lo único → es un error
      if (!pagoRegistrado) {
        throw new InternalServerErrorException(
          `No se pudo enviar el email: ${emailError}`,
        );
      }
      // el pago ya quedó registrado en la planilla, solo falló el mail
      return {
        success: true,
        pagoRegistrado,
        email: { success: false, error: emailError },
      };
    }

    return {
      success: true,
      pagoRegistrado,
      email: { success: true, error: null },
    };
  }

  private async registrarPago(dto: CreateReciboDto) {
    const { depto, sheetId } = await this.getDeptoConSheet(dto.id_depto);
    await this.callN8n('registrar-pago', {
      sheetId,
      anio: dto.anio,
      depto: buildDeptoKey(depto),
      meses: dto.meses,
    });
  }

  // sin sheetId n8n no puede ubicar la planilla del edificio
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

    const body = (await response.json().catch(() => null)) as
      | (T & { error?: string })
      | null;

    if (!response.ok) {
      console.error(`n8n ${path} respondió ${response.status}:`, body);
      throw n8nErrorToException(response.status, body?.error);
    }
    return body as T;
  }
}
