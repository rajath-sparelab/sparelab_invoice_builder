import {
  BadRequestException,
  Body,
  Controller,
  NotFoundException,
  Param,
  Post,
  Res,
} from '@nestjs/common';
import {
  generatePdfRequestSchema,
  type GeneratePdfRequest,
} from './dto/generate-pdf.dto';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { PdfService } from './pdf.service';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { Response } from 'express';
import {
  calculateDocumentFinancials,
  determineGstTreatment,
  mapPrecisionLineItem,
  validateFinancialDocumentInput,
  type TemplateConfiguration,
} from '@sparelab/contracts';

/**
 * PDF generation endpoint.
 *
 * POST /templates/:id/pdf
 *
 * Body: { data: DocumentData, filename?: string }
 *
 * Returns the generated PDF as application/pdf with a Content-Disposition
 * attachment header so the browser downloads it.
 */
@Controller('templates')
export class PdfController {
  constructor(
    private readonly pdfService: PdfService,
    private readonly prisma: PrismaService,
  ) {}

  @Post(':id/pdf')
  async generatePdf(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(generatePdfRequestSchema))
    dto: GeneratePdfRequest,
    @Res() res: Response,
  ) {
    // Verify template access.
    const template = await this.prisma.documentTemplate.findUnique({
      where: { id },
    });

    if (!template) {
      throw new NotFoundException(`Template with id "${id}" not found`);
    }

    // Use the provided configuration (e.g. unsaved editor draft) or fall back
    // to the template's current version configuration as the source of truth.
    let config = dto.configuration;
    if (!config) {
      if (!template.currentVersionId) {
        throw new NotFoundException(
          `Template "${id}" has no version to generate a PDF from`,
        );
      }
      const version = await this.prisma.documentTemplateVersion.findUnique({
        where: { id: template.currentVersionId },
      });

      if (!version) {
        throw new NotFoundException(
          `Version "${template.currentVersionId}" not found for template "${id}"`,
        );
      }
      config = version.configuration as unknown as TemplateConfiguration;
    }

    const data = this.applyAuthoritativeFinancials(dto.data);

    const { pdf, filename, size } = await this.pdfService.generatePdf(
      config,
      data,
      dto.filename,
    );

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': String(size),
    });
    res.send(pdf);
  }

  /**
   * If payload looks like a financial document, recalculate authoritative totals/line values.
   * On invalid/incomplete financial payload, keep original data (template/PDF may be non-financial).
   */
  private applyAuthoritativeFinancials(data: unknown): unknown {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return data;
    const d: any = { ...(data as any) };
    const items = Array.isArray(d.items) ? d.items : null;
    if (!items || items.length === 0) return data;

    const looksFinancial = items.some((r: any) => r && typeof r === 'object' && (
      'rate' in r || 'unitPrice' in r || 'gstPercent' in r || 'gstRate' in r || 'hsnSac' in r || 'taxableAmount' in r
    ));
    if (!looksFinancial) return data;

    const parsePlaceOfSupply = (raw: any, fallbackState?: string, fallbackCode?: string) => {
      if (raw && typeof raw === 'object') {
        return {
          state: String(raw.state || fallbackState || '').trim(),
          stateCode: String(raw.stateCode || fallbackCode || '').trim(),
        };
      }
      const text = String(raw ?? '').trim();
      const m = text.match(/^(.*?)(?:\s*[\(-]?\s*(\d{2})\s*\)?)?$/);
      const state = (m?.[1] || text || fallbackState || '').trim();
      const stateCode = String((m?.[2] || fallbackCode || '')).trim();
      return { state, stateCode };
    };
    const requiredState = (label: string, state: string, code: string) => {
      const s = String(state || '').trim();
      const c = String(code || '').trim();
      if (!s || !c) {
        throw new BadRequestException(
          `Financial validation failed: ${label} state and state code are required for GST determination`,
        );
      }
      if (!/^\d{2}$/.test(c)) {
        throw new BadRequestException(`Financial validation failed: ${label} state code must be a 2-digit code`);
      }
      return { state: s, stateCode: c };
    };

    try {
      const supplier = requiredState(
        'Supplier',
        d.seller?.state ?? d.supplier?.state,
        d.seller?.stateCode ?? d.supplier?.stateCode,
      );
      const buyerStateCode = String(d.customer?.stateCode ?? d.buyer?.stateCode ?? '').trim();
      const buyerState = String(d.customer?.state ?? d.buyer?.state ?? '').trim();
      const posRaw = d.document?.placeOfSupply ?? d.placeOfSupply;
      const posParsed = parsePlaceOfSupply(posRaw, buyerState || undefined, buyerStateCode || d.document?.placeOfSupplyStateCode || undefined);
      const placeOfSupply = requiredState('Place of supply', posParsed.state, posParsed.stateCode);

      const input = {
        documentType: d.documentType || 'TAX_INVOICE',
        currency: d.currency || 'INR',
        issueDate: String(d.document?.date || d.issueDate || new Date().toISOString().slice(0, 10)),
        dueDate: d.document?.dueDate || d.dueDate || undefined,
        validityDate: d.validityDate || undefined,
        financialYear: String(d.document?.financialYear || d.financialYear || '26-27'),
        supplier: {
          name: String(d.seller?.name || d.supplier?.name || 'Supplier'),
          address: String(d.seller?.address || d.supplier?.address || 'Address'),
          gstin: d.seller?.gstin || d.supplier?.gstin || undefined,
          state: supplier.state,
          stateCode: supplier.stateCode,
        },
        buyer: {
          name: String(d.customer?.name || d.buyer?.name || 'Buyer'),
          address: String(d.customer?.billingAddress || d.customer?.address || d.buyer?.address || 'Address'),
          gstin: d.customer?.gstin || d.buyer?.gstin || undefined,
          state: buyerState || placeOfSupply.state,
          stateCode: buyerStateCode || placeOfSupply.stateCode,
        },
        billingAddress: String(d.customer?.billingAddress || d.billingAddress || d.customer?.address || d.buyer?.address || 'Address'),
        shippingAddress: String(d.customer?.shippingAddress || d.shippingAddress || d.customer?.billingAddress || d.billingAddress || 'Address'),
        placeOfSupply,
        items: items.map((r: any, i: number) => ({
          itemId: String(r.itemId || r._id || `item-${i + 1}`),
          partNumber: String(r.partNumber || r.sku || r.code || `ITEM-${i + 1}`),
          description: String(r.description || r.name || 'Item'),
          hsnSac: String(r.hsnSac || r.hsn || '0000'),
          quantity: Number(String(r.quantity ?? 0).replace(/,/g, '')) || 0,
          unit: String(r.unit || 'Nos'),
          unitPrice: Number(String(r.rate ?? r.unitPrice ?? 0).replace(/,/g, '')) || 0,
          discountType: (r.discountType === 'PERCENTAGE' ? 'PERCENTAGE' : 'FIXED'),
          discountValue: Number(String(r.discount ?? r.discountAmount ?? r.discountValue ?? 0).replace(/,/g, '')) || 0,
          gstRate: Number(String(r.gstPercent ?? r.gstRate ?? 0).replace('%', '')) || 0,
          pricingBasis: (r.pricingBasis === 'TAX_INCLUSIVE' ? 'TAX_INCLUSIVE' : 'TAX_EXCLUSIVE'),
          taxTreatment: r.taxTreatment || 'STANDARD',
          reverseCharge: Boolean(r.reverseCharge),
          customFields: r.customFields,
        })),
        additionalCharges: Array.isArray(d.additionalCharges) ? d.additionalCharges : [],
        roundingAdjustment: Number(d.roundingAdjustment || 0) || 0,
        customFields: d.customFields,
      };

      const validated = validateFinancialDocumentInput(input);
      const out = calculateDocumentFinancials(validated);
      const determination = determineGstTreatment({
        supplierState: input.supplier.state,
        supplierStateCode: input.supplier.stateCode,
        placeOfSupply: input.placeOfSupply?.state,
        placeOfSupplyStateCode: input.placeOfSupply?.stateCode,
      });
      const mergedItems = items.map((r: any, i: number) => {
        const c: any = out.items[i];
        if (!c) return r;
        const mapped = mapPrecisionLineItem({
          quantity: c.quantity,
          unitPrice: c.unitPrice,
          discountAmount: c.discountAmount,
          discountType: c.discountType,
          discountValue: c.discountValue,
          gstRate: c.gstRate,
          taxableAmount: c.taxableAmount,
          cgst: c.cgst,
          sgst: c.sgst,
          igst: c.igst,
          lineTotal: c.lineTotal,
          gstTreatment: determination.treatment,
        });
        return {
          ...r,
          quantity: c.quantity,
          rate: c.unitPrice,
          unitPrice: c.unitPrice,
          discount: c.discountValue,
          discountType: c.discountType,
          discountAmount: c.discountAmount,
          discountPerQty: mapped.discountPerQty,
          unitPriceAfterDiscount: mapped.unitPriceAfterDiscount,
          gstPercent: `${c.gstRate}%`,
          gstRate: c.gstRate,
          taxableAmount: c.taxableAmount.toFixed(2),
          netTaxableAmount: mapped.netTaxableAmount,
          cgstPercent: mapped.cgstPercent,
          cgstAmount: mapped.cgstAmount,
          sgstPercent: mapped.sgstPercent,
          sgstAmount: mapped.sgstAmount,
          igstPercent: mapped.igstPercent,
          igstAmount: mapped.igstAmount,
          totalAmount: mapped.totalAmount,
          taxAmount: c.taxAmount.toFixed(2),
        };
      });

      // Compute summary from rounded row values so displayed values reconcile.
      // Engine keeps scale 4 internally; summing already-rounded row values prevents
      // paise-level drift between line items and summary totals.
      const summaryCgst = mergedItems.reduce((acc: number, it: any) => acc + Number(String(it.cgstAmount ?? 0).replace(/,/g, '')), 0);
      const summarySgst = mergedItems.reduce((acc: number, it: any) => acc + Number(String(it.sgstAmount ?? 0).replace(/,/g, '')), 0);
      const summaryIgst = mergedItems.reduce((acc: number, it: any) => acc + Number(String(it.igstAmount ?? 0).replace(/,/g, '')), 0);
      const summaryTaxable = mergedItems.reduce((acc: number, it: any) => acc + Number(String(it.netTaxableAmount ?? it.taxableAmount ?? 0).replace(/,/g, '')), 0);
      const summaryTax = summaryCgst + summarySgst + summaryIgst;
      const summaryTotal = summaryTaxable + summaryTax;

      return {
        ...d,
        subtotal: out.grossSubtotal.toFixed(2),
        discount: out.totalDiscount.toFixed(2),
        taxTotal: summaryTax.toFixed(2),
        total: summaryTotal.toFixed(2),
        items: mergedItems,
        totals: {
          ...(d.totals || {}),
          subtotal: out.grossSubtotal.toFixed(2),
          discount: out.totalDiscount.toFixed(2),
          totalDiscountGiven: out.totalDiscount.toFixed(2),
          taxableValue: summaryTaxable.toFixed(2),
          totalTaxableAmount: summaryTaxable.toFixed(2),
          netTaxableAmount: summaryTaxable.toFixed(2),
          cgst: summaryCgst.toFixed(2),
          sgst: summarySgst.toFixed(2),
          igst: summaryIgst.toFixed(2),
          cgstAmount: summaryCgst.toFixed(2),
          sgstAmount: summarySgst.toFixed(2),
          igstAmount: summaryIgst.toFixed(2),
          totalTax: summaryTax.toFixed(2),
          taxTotal: summaryTax.toFixed(2),
          total: summaryTotal.toFixed(2),
          grandTotal: summaryTotal.toFixed(2),
          amountInWords: out.amountInWords,
        },
        roundedOffTotal: Math.round(summaryTotal),
      };
    } catch (err) {
      // For financial-looking payloads, do not silently export inconsistent/stale values.
      if (looksFinancial) {
        const msg = err instanceof Error ? err.message : 'Invalid financial data';
        throw new BadRequestException(`Financial validation failed: ${msg}`);
      }
      return data;
    }
  }
}
