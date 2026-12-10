import {
  IsInt,
  IsArray,
  ArrayMinSize,
  ArrayUnique,
  IsString,
  Matches,
  MaxLength,
  Min,
  Max,
  ValidateIf,
  IsPositive,
  IsBoolean,
  IsOptional,
  IsIn,
} from 'class-validator';
import { MESES } from '../helpers/meses';
import { ANIO_INVALIDO, ANIO_MAX, ANIO_MIN } from '../helpers/anio';

const CUSTOM_OBLIGATORIO =
  'customPeriodo es obligatorio en período personalizado';

// Datos para armar el PDF del recibo (POST /recibos/vista-previa).
// Cobranza lo extiende con lo del mail (RegistrarPagoDto).
export class CreateReciboDto {
  @IsInt()
  id_depto: number;

  @IsInt()
  id_tit: number;

  @IsInt({ message: ANIO_INVALIDO })
  @Min(ANIO_MIN, { message: ANIO_INVALIDO })
  @Max(ANIO_MAX, { message: ANIO_INVALIDO })
  anio: number;

  // solo en período normal; en período personalizado no se usa (ni PDF ni planilla)
  @ValidateIf((o: CreateReciboDto) => !o.useCustomPeriodo)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique({ message: 'Hay meses repetidos' })
  @IsString({ each: true })
  @IsIn(MESES, { each: true, message: 'Mes inválido (Enero ... Diciembre)' })
  meses?: string[];

  @IsPositive()
  monto: number;

  @IsBoolean()
  @IsOptional()
  useCustomPeriodo?: boolean;

  // obligatorio (y no vacío) en período personalizado
  @ValidateIf((o: CreateReciboDto) => !!o.useCustomPeriodo)
  @IsString({ message: CUSTOM_OBLIGATORIO })
  @Matches(/\S/, { message: CUSTOM_OBLIGATORIO })
  @MaxLength(100, { message: 'customPeriodo: máximo 100 caracteres' })
  customPeriodo?: string;
}
