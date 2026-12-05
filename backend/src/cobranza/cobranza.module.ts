import { Module } from '@nestjs/common';
import { CobranzaController } from './cobranza.controller';
import { CobranzaService } from './cobranza.service';
import { PlanillaPagosService } from './planilla-pagos.service';
import { RecibosModule } from 'src/recibos/recibos.module';
import { MailModule } from 'src/mail/mail.module';

// Cobranza: estado y registro de pagos (planilla de Google vía n8n).
@Module({
  controllers: [CobranzaController],
  providers: [CobranzaService, PlanillaPagosService],
  imports: [RecibosModule, MailModule],
})
export class CobranzaModule {}
