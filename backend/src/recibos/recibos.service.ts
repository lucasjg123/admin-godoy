import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateReciboDto } from './dto/create-recibo.dto';
import { PrinterService } from 'src/printer/printer.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { buildReciboTemplate } from './template/recibo.template';
import { mapToReciboPdfData } from './helpers/map-recibo';

// Recibo = comprobante de una cobranza. Solo arma el PDF:
// no sabe nada de n8n, de la planilla ni de mails (eso es de cobranza).
@Injectable()
export class RecibosService {
  constructor(
    private prisma: PrismaService,
    private readonly printer: PrinterService,
  ) {}

  // devuelve un recibo pdf
  async create(dto: CreateReciboDto): Promise<PDFKit.PDFDocument> {
    //---- Buscamos info necesaria para complementar recibo en base a las ids
    const depto = await this.prisma.departamentos.findUnique({
      where: { id_depto: dto.id_depto },
      include: {
        edificios: true,
      },
    });
    if (!depto) throw new NotFoundException('Departamento no encontrado');

    const edificio = depto?.edificios;

    const titular = await this.prisma.titulares.findUnique({
      where: { id_tit: dto.id_tit },
    });

    if (!titular) throw new NotFoundException('Titular no encontrado');
    //----

    // creo un objeto normalizado con datos para mandar a la template
    const data = mapToReciboPdfData(dto, edificio, depto, titular);
    // crea la template para crear  el pdf
    const docDefinition = buildReciboTemplate(data);
    return this.printer.createPdf(docDefinition);
  }

  // el recibo ya armado en memoria, para adjuntarlo a un mail
  async createBuffer(dto: CreateReciboDto): Promise<Buffer> {
    const recibo = await this.create(dto);
    return this.printer.bufferPdf(recibo);
  }
}
