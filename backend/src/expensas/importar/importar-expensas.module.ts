import { Module } from '@nestjs/common';
import { ImportarExpensasController } from './importar-expensas.controller';
import { ImportarExpensasService } from './importar-expensas.service';
import { GastosComunesModule } from 'src/gastos-comunes/gastos-comunes.module';
import { DepartamentosModule } from 'src/departamentos/departamentos.module';
import { ExpensasModule } from 'src/expensas/expensas.module';

// Importar expensas: lee el PDF de cupones que manda la administración (uno por depto)
// y actualiza el gasto común del edificio y la expensa de cada depto.
@Module({
  controllers: [ImportarExpensasController],
  providers: [ImportarExpensasService],
  imports: [GastosComunesModule, DepartamentosModule, ExpensasModule],
})
export class ImportarExpensasModule {}
