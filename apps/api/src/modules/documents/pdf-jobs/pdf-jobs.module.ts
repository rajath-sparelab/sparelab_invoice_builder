import { Module, Global } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '../../../infrastructure/database/prisma.module';
import { AuditModule } from '../../audit/audit.module';
import { PdfModule } from '../../pdf/pdf.module';
import { StorageModule } from '../../../modules/storage/storage.module';
import { PdfJobService } from './pdf-job.service';
import { PdfJobsController } from './pdf-jobs.controller';

@Global()
@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    AuditModule,
    PdfModule,
    StorageModule,
  ],
  providers: [PdfJobService],
  controllers: [PdfJobsController],
  exports: [PdfJobService],
})
export class PdfJobsModule {}
