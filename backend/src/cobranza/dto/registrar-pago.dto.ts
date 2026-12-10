import { IsString, MinLength } from 'class-validator';
import { CreateReciboDto } from 'src/recibos/dto/create-recibo.dto';

// "Enviar recibo" (POST /cobranza/registrar-pago): los datos del recibo + el texto del mail.
// Cobranza usa el DTO de recibos, nunca al revés.
export class RegistrarPagoDto extends CreateReciboDto {
  @IsString()
  @MinLength(5)
  mensaje: string;
}
