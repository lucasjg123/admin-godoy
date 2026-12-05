import { Module } from '@nestjs/common';
import { RecibosService } from './recibos.service';
import { RecibosController } from './recibos.controller';
import { PrinterModule } from 'src/printer/printer.module';

@Module({
  controllers: [RecibosController],
  providers: [RecibosService],
  imports: [PrinterModule],
  // cobranza lo usa para armar el recibo que manda por mail
  exports: [RecibosService],
})
export class RecibosModule {}
