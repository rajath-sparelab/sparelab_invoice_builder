import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './infrastructure/database/prisma.module';
import { HealthModule } from './modules/health/health.module';
import { TemplatesModule } from './modules/templates/templates.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { AuditModule } from './modules/audit/audit.module';
import { PdfModule } from './modules/pdf/pdf.module';
import { StorageModule } from './modules/storage/storage.module';
import { CalculationModule } from './modules/calculation/calculation.module';
import { PdfJobsModule } from './modules/documents/pdf-jobs/pdf-jobs.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.development', '.env'],
    }),
    PrismaModule,
    HealthModule,
    TemplatesModule,
    DocumentsModule,
    AuditModule,
    PdfModule,
    StorageModule,
    CalculationModule,
    PdfJobsModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
