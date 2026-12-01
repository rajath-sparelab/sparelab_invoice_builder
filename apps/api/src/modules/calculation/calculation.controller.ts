import {
  Body,
  Controller,
  Post,
  Param,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { CalculationService } from './calculation.service';
import { CalculateDocumentDto, IssueDocumentDto } from './dto';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import {
  CalculateDocumentRequestSchema,
  IssueDocumentRequestSchema,
} from '@sparelab/contracts';

/**
 * Calculation controller.
 *
 * Endpoints:
 *   POST /documents/calculate          — validate + calculate financial values (preview/draft)
 *   POST /documents/:id/issue          — issue/finalize a document, allocate an official number
 */
@Controller('documents')
export class CalculationController {
  constructor(private readonly calculation: CalculationService) {}

  @Post('calculate')
  @HttpCode(HttpStatus.OK)
  async calculate(
    @Body(new ZodValidationPipe(CalculateDocumentRequestSchema))
    dto: CalculateDocumentDto,
  ) {
    return this.calculation.calculate(dto);
  }

  @Post(':id/issue')
  @HttpCode(HttpStatus.OK)
  async issue(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(IssueDocumentRequestSchema))
    dto: IssueDocumentDto,
  ) {
    if (dto.documentId && dto.documentId !== id) {
      throw new BadRequestException('documentId in body does not match URL');
    }
    return this.calculation.issue(dto);
  }
}
