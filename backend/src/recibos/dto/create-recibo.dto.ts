import {
  IsInt,
  IsArray,
  ArrayMinSize,
  IsString,
  MinLength,
  IsPositive,
  IsBoolean,
  IsOptional,
  IsIn,
} from 'class-validator';
import { MESES } from '../helpers/meses';

// Datos para armar el PDF del recibo (POST /recibos/vista-previa).
// Cobranza lo extiende con lo del mail (RegistrarPagoDto).
export class CreateReciboDto {
  @IsInt()
  id_depto: number;

  @IsInt()
  id_tit: number;

  @IsString()
  @MinLength(4)
  anio: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  @IsIn(MESES, { each: true, message: 'Mes inválido (Enero ... Diciembre)' })
  meses: string[];

  @IsPositive()
  monto: number;

  @IsBoolean()
  @IsOptional()
  useCustomPeriodo?: boolean;

  @IsString()
  @IsOptional()
  customPeriodo?: string;
}
