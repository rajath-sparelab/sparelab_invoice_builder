import { Module } from '@nestjs/common';
import { TemplatesController } from './templates.controller';
import { TemplatesService } from './templates.service';
import { AutomotiveTemplateSeedService } from './templates/automotive-template-seed.service';
import { PrismaModule } from '../../infrastructure/database/prisma.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [PrismaModule, AuditModule],
  controllers: [TemplatesController],
  providers: [TemplatesService, AutomotiveTemplateSeedService],
  exports: [TemplatesService],
})
export class TemplatesModule {}
