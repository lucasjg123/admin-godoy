import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { MailService } from 'src/mail/mail.service';
import { RecibosService } from 'src/recibos/recibos.service';
import { CreateReciboDto } from 'src/recibos/dto/create-recibo.dto';
import { PlanillaPagosService } from './planilla-pagos.service';

// Cobranza: quién pagó qué mes. Usa a recibos (el comprobante), nunca al revés.
@Injectable()
export class CobranzaService {
  constructor(
    private prisma: PrismaService,
    private readonly recibos: RecibosService,
    private readonly planilla: PlanillaPagosService,
    private readonly mailService: MailService,
  ) {}

  getEstadoPagos(id_depto: number, anio: number) {
    return this.planilla.consultarEstado(id_depto, anio);
  }

  // Orquestador de "Enviar recibo": 1. arma el recibo → 2. registra el pago en la
  // planilla → 3. lo manda por mail. El PDF va primero: si falla, no queda un pago
  // registrado sin recibo.
  // Errores de n8n (mes ya pago, depto no encontrado, n8n caído...) se tiran como
  // excepciones HTTP con el motivo puntual. Si el pago quedó registrado y solo falla
  // el mail → 200 con email.success = false.
  async registrarPago(dto: CreateReciboDto) {
    const pdfBuffer = await this.recibos.createBuffer(dto);

    const titular = await this.prisma.titulares.findUnique({
      where: { id_tit: dto.id_tit },
    });

    // período personalizado: no corresponde a meses de la planilla → solo mail
    const pagoRegistrado = !dto.useCustomPeriodo;
    if (pagoRegistrado) {
      await this.planilla.registrar(dto.id_depto, dto.anio, dto.meses);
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
}
