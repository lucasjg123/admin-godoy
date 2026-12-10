import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { MailService } from 'src/mail/mail.service';
import { RecibosService } from 'src/recibos/recibos.service';
import { RegistrarPagoDto } from './dto/registrar-pago.dto';
import { PlanillaPagosService } from './planilla-pagos.service';

// Resultado del registro en la planilla. En período personalizado no se registra:
// success = false y error = null. Si el registro falla se lanza la excepción (no llega acá).
type RegistroPago = {
  success: boolean;
  error: string | null;
  meses?: string[]; // ['Enero', 'Febrero']
  valor?: string | null; // 'P.T. 8/12'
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

  // Registra un pago en la planilla y envía un email con el recibo.
  async registrarPago(dto: RegistrarPagoDto) {
    const pdfBuffer = await this.recibos.adjuntarPdf(dto);

    const titular = await this.prisma.titulares.findUnique({
      where: { id_tit: dto.id_tit },
    });

    // si no es periodo personalizado registramos el pago en la planilla.
    // Si falla (ej. mes ya pago → 409) se corta acá: no se manda el mail.
    let registro_pagos: RegistroPago = { success: false, error: null };
    if (!dto.useCustomPeriodo) {
      const { meses, valor } = await this.planillaPagos.registrar_pago(
        dto.id_depto,
        dto.anio,
        dto.meses ?? [], // el DTO lo exige en período normal
      );
      registro_pagos = { success: true, error: null, meses, valor };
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
      if (!registro_pagos.success) {
        throw new InternalServerErrorException(
          `No se pudo enviar el email: ${emailError}`,
        );
      }
      // el pago ya quedó registrado en la planilla, solo falló el mail
      return {
        success: true,
        registro_pagos,
        email: { success: false, error: emailError },
      };
    }

    return {
      success: true,
      registro_pagos,
      email: { success: true, error: null },
    };
  }
}
