import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { MailService } from 'src/mail/mail.service';
import { RecibosService } from 'src/recibos/recibos.service';
import { RegistrarPagoDto } from './dto/registrar-pago.dto';
import { PlanillaPagosService } from './planilla-pagos.service';

// Lo que quedó escrito en la planilla; null en período personalizado (no se registra).
// Sin success / error: si el registro falla se lanza la excepción (no hay respuesta).
type RegistroPago = {
  meses: string[]; // ['Enero', 'Febrero']
  valor: string | null; // 'P.T. 8/12'
} | null;

// El mail sí puede fallar sin cortar todo (el pago ya quedó): por eso lleva success / error.
type ResultadoEmail = { success: boolean; error: string | null };

// Respuesta de POST /cobranza/registrar-pago (201). success = salió todo (= email.success).
export type RegistrarPagoResponse = {
  success: boolean;
  registro_pagos: RegistroPago;
  email: ResultadoEmail;
};

// Cobranza: quién pagó qué mes. Usa a recibos (el comprobante), nunca al revés.
@Injectable()
export class CobranzaService {
  constructor(
    private prisma: PrismaService,
    private readonly recibos: RecibosService,
    private readonly planillaPagos: PlanillaPagosService,
    private readonly mailService: MailService,
  ) {}

  getEstadoPagos(id_depto: number, anio: number) {
    return this.planillaPagos.consultar_estado(id_depto, anio);
  }

  // "Enviar recibo": PDF → titular → planilla → mail → respuesta.
  async registrarPago(dto: RegistrarPagoDto): Promise<RegistrarPagoResponse> {
    // 1. PDF primero: valida depto y titular (404) antes de tocar la planilla
    const pdf = await this.recibos.adjuntarPdf(dto);

    // 1b. email del titular ANTES de registrar: si no está (404) o falla la base (500)
    // se corta sin haber escrito en la planilla
    const titular = await this.prisma.titulares.findUnique({
      where: { id_tit: dto.id_tit },
    });
    if (!titular) throw new NotFoundException('Titular no encontrado');

    // 2. planilla (solo período normal). Si falla (ej. mes ya pago → 409) se corta acá:
    // no se manda el mail.
    const registro_pagos: RegistroPago = dto.useCustomPeriodo
      ? null
      : await this.planillaPagos.registrar_pago(
          dto.id_depto,
          dto.anio,
          dto.meses ?? [], // el DTO lo exige en período normal
        );

    // 3. mail
    const email = await this.enviarReciboPorMail(dto, pdf, titular.email_tit);

    // sin pago registrado (período personalizado) el mail era lo único → es un error
    if (!email.success && !registro_pagos) {
      throw new InternalServerErrorException(
        `No se pudo enviar el email: ${email.error}`,
      );
    }

    // 4. si el pago quedó y solo falló el mail → 201 igual con success = false
    // (un error haría reintentar y caer en 409)
    return { success: email.success, registro_pagos, email };
  }

  // Manda el recibo al titular. Solo atrapa errores del envío: nunca lanza,
  // devuelve cómo salió (el pago puede estar ya registrado).
  private async enviarReciboPorMail(
    dto: RegistrarPagoDto,
    pdf: Buffer,
    email_tit: string | null,
  ): Promise<ResultadoEmail> {
    try {
      // TODO (temporary-fix): envío de mail comentado hasta que se pida
      // await this.mailService.sendMail({
      //   to: email_tit ?? 'lucas9godoy@gmail.com',
      //   subject: 'Recibo de pago expensas',
      //   text: `${dto.mensaje}`,
      //   attachments: [
      //     {
      //       filename: `recibo_de_pago.pdf`,
      //       content: pdf,
      //       contentType: 'application/pdf',
      //     },
      //   ],
      // });
      return { success: true, error: null };
    } catch (error) {
      const emailError =
        error instanceof Error
          ? error.message
          : 'Error desconocido al enviar email';
      console.error('Error al enviar email:', emailError);
      return { success: false, error: emailError };
    }
  }
}
