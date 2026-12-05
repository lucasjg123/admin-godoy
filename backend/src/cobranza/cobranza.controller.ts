import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { CobranzaService } from './cobranza.service';
import { CreateReciboDto } from 'src/recibos/dto/create-recibo.dto';

@Controller('cobranza')
export class CobranzaController {
  constructor(private readonly cobranzaService: CobranzaService) {}

  // Meses pagos del depto según la planilla: GET /cobranza/estado-pagos/12?anio=2026
  @Get('estado-pagos/:id_depto')
  getEstadoPagos(
    @Param('id_depto', ParseIntPipe) id_depto: number,
    @Query('anio', ParseIntPipe) anio: number,
  ) {
    return this.cobranzaService.getEstadoPagos(id_depto, anio);
  }

  // "Enviar recibo": arma el recibo, registra el pago en la planilla y lo manda por mail
  @Post('registrar-pago')
  registrarPago(@Body() dto: CreateReciboDto) {
    return this.cobranzaService.registrarPago(dto);
  }
}
