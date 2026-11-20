import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Res,
  Query,
  ParseIntPipe,
} from '@nestjs/common';
import { RecibosService } from './recibos.service';
import { CreateReciboDto } from './dto/create-recibo.dto';
import { UpdateReciboDto } from './dto/update-recibo.dto';
import type { Response } from 'express';

@Controller('recibos')
export class RecibosController {
  constructor(private readonly recibosService: RecibosService) {}

  @Post()
  async create(
    @Body() createReciboDto: CreateReciboDto,
    @Res() response: Response,
  ) {
    const pdfDoc = await this.recibosService.create(createReciboDto);
    response.setHeader('Content-Type', 'application/pdf');
    pdfDoc.info.Title = 'Recibo';
    pdfDoc.pipe(response);
    pdfDoc.end();
  }

  // Meses pagos del depto según la planilla: GET /recibos/pagos/12?anio=2026
  @Get('pagos/:id_depto')
  getEstadoPagos(
    @Param('id_depto', ParseIntPipe) id_depto: number,
    @Query('anio', ParseIntPipe) anio: number,
  ) {
    return this.recibosService.getEstadoPagos(id_depto, anio);
  }

  @Post('/send')
  async sendMail(@Body() createReciboDto: CreateReciboDto) {
    const result = await this.recibosService.sendReciboByEmail(createReciboDto);
    return result;
  }
}
