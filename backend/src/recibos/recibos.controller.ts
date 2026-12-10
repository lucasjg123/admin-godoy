import { Controller, Post, Body, Res, HttpCode } from '@nestjs/common';
import { RecibosService } from './recibos.service';
import { CreateReciboDto } from './dto/create-recibo.dto';
import type { Response } from 'express';

// Recibo = comprobante de una cobranza. Enviarlo y registrar el pago es de cobranza
// (POST /cobranza/registrar-pago).
@Controller('recibos')
export class RecibosController {
  constructor(private readonly recibosService: RecibosService) {}

  // PDF del recibo (vista previa / descarga). No crea nada → 200
  @Post('vista-previa')
  @HttpCode(200)
  async vistaPrevia(
    @Body() createReciboDto: CreateReciboDto,
    @Res() response: Response,
  ) {
    const pdfDoc = await this.recibosService.crearPdf(createReciboDto);
    response.setHeader('Content-Type', 'application/pdf');
    pdfDoc.info.Title = 'Recibo';
    pdfDoc.pipe(response);
    pdfDoc.end();
  }
}
