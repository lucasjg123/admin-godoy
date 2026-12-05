import {
  BadRequestException,
  Controller,
  Post,
  Param,
  ParseIntPipe,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ImportarExpensasService } from './importar-expensas.service';

@Controller('expensas/importar')
export class ImportarExpensasController {
  constructor(private readonly importarService: ImportarExpensasService) {}

  // muestra cómo se lee el PDF, sin guardar nada
  @Post('parse')
  @UseInterceptors(FileInterceptor('file'))
  async parse(@UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Debe adjuntar un archivo PDF');
    if (file.mimetype !== 'application/pdf') throw new BadRequestException('El archivo debe ser un PDF');    

    const cupones = await this.importarService.parse(file.buffer);
    return { total: cupones.length, cupones };
  }

  // actualiza el gasto común del edificio y la expensa de cada depto
  @Post('edificio/:id_edif')
  @UseInterceptors(FileInterceptor('file'))
  async aplicar(
    @UploadedFile() file: Express.Multer.File,
    @Param('id_edif', ParseIntPipe) id_edif: number
  ) {
    if (!file) throw new BadRequestException('Debe adjuntar un archivo PDF');
    if (file.mimetype !== 'application/pdf') throw new BadRequestException('El archivo debe ser un PDF');
    return this.importarService.aplicar(file.buffer, id_edif);
  }
}