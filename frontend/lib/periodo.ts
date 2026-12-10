import { mesesLista } from '@/types/meses';

// Edificios que cobran el mes en curso (el resto cobra el mes anterior)
const EDIFICIOS_MES_ACTUAL = [5, 6];

// Mes y año que el recibo propone por defecto.
// El año sale del mismo mes: en enero, "mes anterior" = Diciembre del año pasado.
export function periodoPorDefecto(hoy: Date, id_edif: number) {
  const fecha = EDIFICIOS_MES_ACTUAL.includes(id_edif)
    ? hoy
    : new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
  return { mes: mesesLista[fecha.getMonth()], anio: fecha.getFullYear() };
}
