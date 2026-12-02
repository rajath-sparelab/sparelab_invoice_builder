'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useParams } from 'next/navigation';
import { apiService } from '@/services/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  type FinancialDocumentInput,
  type StandardGstRate,
} from '@sparelab/contracts';

interface BusinessDocumentFormValues {
  supplierName: string;
  supplierAddress: string;
  supplierGstin: string;
  supplierState: string;
  supplierStateCode: string;
  buyerName: string;
  buyerAddress: string;
  buyerGstin: string;
  buyerState: string;
  buyerStateCode: string;
  billingAddress: string;
  shippingAddress: string;
  placeOfSupplyState: string;
  placeOfSupplyStateCode: string;
  issueDate: string;
  dueDate: string;
  financialYear: string;
  items: Array<{
    itemId: string;
    partNumber: string;
    description: string;
    hsnSac: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    discountType: 'PERCENTAGE' | 'FIXED';
    discountValue: number;
    gstRate: number;
    pricingBasis: 'TAX_EXCLUSIVE' | 'TAX_INCLUSIVE';
    taxTreatment: 'STANDARD' | 'ZERO_RATED' | 'NIL_RATED' | 'EXEMPT' | 'NON_GST' | 'REVERSE_CHARGE';
    reverseCharge: boolean;
  }>;
}

const initialItem = (id: string) => ({
  itemId: id,
  partNumber: '',
  description: '',
  hsnSac: '',
  quantity: 1,
  unit: 'Nos',
  unitPrice: 0,
  discountType: 'PERCENTAGE' as const,
  discountValue: 0,
  gstRate: 18,
  pricingBasis: 'TAX_EXCLUSIVE' as const,
  taxTreatment: 'STANDARD' as const,
  reverseCharge: false,
});

export default function BusinessDocumentPage() {
  const params = useParams<{ id: string }>();
  const documentId = params!.id;

  const [values, setValues] = useState<BusinessDocumentFormValues>({
    supplierName: 'SpareLab Auto Parts Pvt. Ltd.',
    supplierAddress: '123 Industrial Area, MIDC, Andheri East, Mumbai, Maharashtra 400093',
    supplierGstin: '27AABCU9603R1ZM',
    supplierState: 'Karnataka',
    supplierStateCode: '29',
    buyerName: 'Acme Motors Pvt. Ltd.',
    buyerAddress: '456 Market Street, Bengaluru, Karnataka 560001',
    buyerGstin: '29ABCDE1234F1Z5',
    buyerState: 'Karnataka',
    buyerStateCode: '29',
    billingAddress: '456 Market Street, Bengaluru, Karnataka 560001',
    shippingAddress: '456 Market Street, Bengaluru, Karnataka 560001',
    placeOfSupplyState: 'Karnataka',
    placeOfSupplyStateCode: '29',
    issueDate: new Date().toISOString().slice(0, 10),
    dueDate: '',
    financialYear: '26-27',
    items: [initialItem('item-1')],
  });

  const [calculated, setCalculated] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issued, setIssued] = useState<{
    documentNumber: string;
    financialYear: string;
    status: string;
    issuedAt: string;
  } | null>(null);
  const [documentLoaded, setDocumentLoaded] = useState(false);
  const [pdfJob, setPdfJob] = useState<{
    jobId: string;
    documentId: string;
    status: string;
    createdAt: string;
    completedAt?: string;
    downloadAvailable: boolean;
    failureCategory?: string;
    sanitizedErrorMessage?: string;
  } | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<{
    downloadUrl: string;
    expiresIn: number;
    filename: string;
  } | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const pdfPollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const templateVersionIdRef = useRef<string>('');

  const buildInput = useCallback(
    (): FinancialDocumentInput => ({
      documentType: 'TAX_INVOICE',
      currency: 'INR',
      issueDate: values.issueDate,
      dueDate: values.dueDate || undefined,
      financialYear: values.financialYear,
      supplier: {
        name: values.supplierName,
        address: values.supplierAddress,
        gstin: values.supplierGstin || undefined,
        state: values.supplierState,
        stateCode: values.supplierStateCode,
      },
      buyer: {
        name: values.buyerName,
        address: values.buyerAddress,
        gstin: values.buyerGstin || undefined,
        state: values.buyerState,
        stateCode: values.buyerStateCode,
      },
      billingAddress: values.billingAddress,
      shippingAddress: values.shippingAddress,
      placeOfSupply: {
        state: values.placeOfSupplyState,
        stateCode: values.placeOfSupplyStateCode,
      },
      items: values.items.map((item) => ({
        itemId: item.itemId,
        partNumber: item.partNumber,
        description: item.description,
        hsnSac: item.hsnSac,
        quantity: item.quantity,
        unit: item.unit,
        unitPrice: item.unitPrice,
        discountType: item.discountType,
        discountValue: item.discountValue,
        gstRate: item.gstRate as StandardGstRate,
        pricingBasis: item.pricingBasis,
        taxTreatment: item.taxTreatment,
        reverseCharge: item.reverseCharge,
      })),
      additionalCharges: [],
      roundingAdjustment: 0,
    }),
    [values],
  );

  const handleCalculate = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiService.calculateDocument({
        templateVersionId: templateVersionIdRef.current,
        documentType: 'TAX_INVOICE',
        data: buildInput(),
      });
      setCalculated(response.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Calculation failed.',
      );
    } finally {
      setLoading(false);
    }
  }, [buildInput, templateVersionIdRef]);

  // Populate the form from an existing persisted document so the issue flow
  // operates on the same record that was created earlier.
  useEffect(() => {
    (async () => {
      try {
        const document = await apiService.getDocument(documentId);
        templateVersionIdRef.current = document.templateVersionId;
        const data = document.data as FinancialDocumentInput | undefined;
        if (data) {
          setValues({
            supplierName: data.supplier?.name ?? '',
            supplierAddress: data.supplier?.address ?? '',
            supplierGstin: data.supplier?.gstin ?? '',
            supplierState: data.supplier?.state ?? '',
            supplierStateCode: data.supplier?.stateCode ?? '',
            buyerName: data.buyer?.name ?? '',
            buyerAddress: data.buyer?.address ?? '',
            buyerGstin: data.buyer?.gstin ?? '',
            buyerState: data.buyer?.state ?? '',
            buyerStateCode: data.buyer?.stateCode ?? '',
            billingAddress: data.billingAddress ?? '',
            shippingAddress: data.shippingAddress ?? '',
            placeOfSupplyState: data.placeOfSupply?.state ?? '',
            placeOfSupplyStateCode: data.placeOfSupply?.stateCode ?? '',
            issueDate: data.issueDate ?? new Date().toISOString().slice(0, 10),
            dueDate: data.dueDate ?? '',
            financialYear: data.financialYear ?? '26-27',
            items: (data.items ?? []).map((item: any) => ({
              itemId: item.itemId ?? `item-${Date.now()}`,
              partNumber: item.partNumber ?? '',
              description: item.description ?? '',
              hsnSac: item.hsnSac ?? '',
              quantity: item.quantity ?? 1,
              unit: item.unit ?? 'Nos',
              unitPrice: item.unitPrice ?? 0,
              discountType: item.discountType ?? 'PERCENTAGE',
              discountValue: item.discountValue ?? 0,
              gstRate: item.gstRate ?? 18,
              pricingBasis: item.pricingBasis ?? 'TAX_EXCLUSIVE',
              taxTreatment: item.taxTreatment ?? 'STANDARD',
              reverseCharge: item.reverseCharge ?? false,
            })),
          });
        }
        if (document.documentNumber) {
          setIssued({
            documentNumber: document.documentNumber,
            financialYear: document.financialYear ?? '',
            status: document.status,
            issuedAt: document.issuedAt ?? '',
          });
        }
      } catch {
        // Document may not exist yet; the form keeps its defaults.
      } finally {
        setDocumentLoaded(true);
      }
    })();
  }, [documentId]);

  const handleIssue = useCallback(async () => {
    if (!calculated) return;
    if (!documentLoaded) return;
    setLoading(true);
    setError(null);
    try {
      const response = await apiService.issueDocument(documentId, {
        createdBy: undefined,
      });
      setIssued(response.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Issue failed.');
    } finally {
      setLoading(false);
    }
  }, [calculated, documentId, documentLoaded]);

  // Request asynchronous PDF generation for the issued document.
  const handleGeneratePdf = useCallback(async () => {
    if (!issued) return;
    setPdfLoading(true);
    setError(null);
    try {
      const response = await apiService.createPdfJob(documentId, {
        createdBy: undefined,
      });
      setPdfJob({
        jobId: response.jobId,
        documentId: response.documentId,
        status: response.status,
        createdAt: new Date().toISOString(),
        downloadAvailable: response.status === 'COMPLETED',
      });
      startPdfPolling();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF generation request failed.');
    } finally {
      setPdfLoading(false);
    }
  }, [documentId, issued]);

  // Poll for PDF job status until terminal state.
  const startPdfPolling = useCallback(() => {
    if (pdfPollRef.current) clearInterval(pdfPollRef.current);
    pdfPollRef.current = setInterval(async () => {
      if (!pdfJob) return;
      if (pdfJob.status === 'COMPLETED' || pdfJob.status === 'FAILED') {
        stopPdfPolling();
        return;
      }
      try {
        const status = await apiService.getPdfJobStatus(documentId, pdfJob.jobId);
        setPdfJob(status);
        if (status.downloadAvailable && !downloadUrl) {
          try {
            const url = await apiService.getPdfDownloadUrl(documentId);
            setDownloadUrl(url);
          } catch {
            // Download URL will be available after the component re-renders
            // with downloadAvailable=true; user can click Download.
          }
        }
      } catch {
        // Polling errors are non-fatal; the interval keeps running.
      }
    }, 3000);
  }, [documentId, pdfJob, downloadUrl]);

  const stopPdfPolling = useCallback(() => {
    if (pdfPollRef.current) {
      clearInterval(pdfPollRef.current);
      pdfPollRef.current = null;
    }
  }, []);

  const handleRetryPdf = useCallback(async () => {
    if (!pdfJob) return;
    setPdfLoading(true);
    setError(null);
    try {
      const response = await apiService.retryPdfJob(documentId, pdfJob.jobId, {
        createdBy: undefined,
      });
      setPdfJob({
        jobId: response.jobId,
        documentId: response.documentId,
        status: response.status,
        createdAt: new Date().toISOString(),
        downloadAvailable: response.status === 'COMPLETED',
      });
      startPdfPolling();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF retry failed.');
    } finally {
      setPdfLoading(false);
    }
  }, [documentId, pdfJob]);

  const handleDownloadPdf = useCallback(async () => {
    if (!downloadUrl) return;
    try {
      window.location.href = downloadUrl.downloadUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed.');
    }
  }, [downloadUrl]);

  const handleAddItem = useCallback(() => {
    const id = `item-${Date.now()}`;
    setValues((prev) => ({ ...prev, items: [...prev.items, initialItem(id)] }));
  }, []);

  const handleRemoveItem = useCallback((id: string) => {
    setValues((prev) => ({
      ...prev,
      items: prev.items.filter((i) => i.itemId !== id),
    }));
  }, []);

  const handleChange = useCallback(
    (key: string, value: any) => {
      setValues((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const handleItemChange = useCallback(
    (index: number, key: string, value: any) => {
      setValues((prev) => {
        const items = [...prev.items];
        items[index] = { ...items[index], [key]: value };
        return { ...prev, items };
      });
    },
    [],
  );

  // Auto-calculate when inputs change (debounced implicitly by user action).
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      handleCalculate();
    }, 800);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [values, handleCalculate]);

  // Clean up polling on unmount.
  useEffect(() => {
    return () => {
      stopPdfPolling();
    };
  }, [stopPdfPolling]);

  const totals = useMemo(() => {
    if (!calculated) return null;
    return {
      subtotal: calculated.grossSubtotal,
      discount: calculated.totalDiscount,
      taxableValue: calculated.totalTaxableAmount,
      cgst: calculated.cgst,
      sgst: calculated.sgst,
      igst: calculated.igst,
      grandTotal: calculated.grandTotal,
      amountInWords: calculated.amountInWords,
    };
  }, [calculated]);

  return (
    <main className="mx-auto w-full max-w-[1400px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            Business Document — Tax Invoice
          </p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Financial Document Entry
          </h1>
          <p className="text-sm text-muted-foreground">
            Enter document data. Financial values are calculated by the
            backend and displayed here. Totals update as inputs change.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 p-4">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}

      {!documentLoaded && (
        <p className="text-sm text-muted-foreground">Loading document…</p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Party details */}
        <Card>
          <CardHeader>
            <CardTitle>Party Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <div className="text-xs font-medium text-foreground mb-1">Supplier Name</div>
                <Input
                  value={values.supplierName}
                  onChange={(e) => handleChange('supplierName', e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-medium text-foreground mb-1">Buyer Name</div>
                <Input
                  value={values.buyerName}
                  onChange={(e) => handleChange('buyerName', e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <div className="text-xs font-medium text-foreground mb-1">Supplier GSTIN</div>
                <Input
                  value={values.supplierGstin}
                  onChange={(e) =>
                    handleChange('supplierGstin', e.target.value)
                  }
                />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-medium text-foreground mb-1">Buyer GSTIN</div>
                <Input
                  value={values.buyerGstin}
                  onChange={(e) => handleChange('buyerGstin', e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-4 gap-4">
              <div className="space-y-1">
                <div className="text-xs font-medium text-foreground mb-1">Supplier State Code</div>
                <Input
                  value={values.supplierStateCode}
                  onChange={(e) =>
                    handleChange('supplierStateCode', e.target.value)
                  }
                />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-medium text-foreground mb-1">Buyer State Code</div>
                <Input
                  value={values.buyerStateCode}
                  onChange={(e) => handleChange('buyerStateCode', e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-medium text-foreground mb-1">Place of Supply Code</div>
                <Input
                  value={values.placeOfSupplyStateCode}
                  onChange={(e) =>
                    handleChange('placeOfSupplyStateCode', e.target.value)
                  }
                />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-medium text-foreground mb-1">Financial Year</div>
                <Input
                  value={values.financialYear}
                  onChange={(e) => handleChange('financialYear', e.target.value)}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Line items */}
        <Card>
          <CardHeader>
            <CardTitle>Line Items</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={handleAddItem}>
                Add Item
              </Button>
            </div>
            <div className="space-y-3">
              {values.items.map((item, index) => (
                <Card key={item.itemId} className="border-[1px] p-3">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                    <div className="space-y-1">
                      <div className="text-xs font-medium text-foreground mb-1">Part No. / SKU</div>
                      <Input
                        value={item.partNumber}
                        onChange={(e) =>
                          handleItemChange(index, 'partNumber', e.target.value)
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs font-medium text-foreground mb-1">Description</div>
                      <Input
                        value={item.description}
                        onChange={(e) =>
                          handleItemChange(index, 'description', e.target.value)
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs font-medium text-foreground mb-1">HSN/SAC</div>
                      <Input
                        value={item.hsnSac}
                        onChange={(e) =>
                          handleItemChange(index, 'hsnSac', e.target.value)
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs font-medium text-foreground mb-1">Qty</div>
                      <Input
                        type="number"
                        value={item.quantity}
                        onChange={(e) =>
                          handleItemChange(index, 'quantity', Number(e.target.value) || 0)
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs font-medium text-foreground mb-1">Unit Price</div>
                      <Input
                        type="number"
                        value={item.unitPrice}
                        onChange={(e) =>
                          handleItemChange(index, 'unitPrice', Number(e.target.value) || 0)
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs font-medium text-foreground mb-1">Discount %</div>
                      <Input
                        type="number"
                        value={item.discountValue}
                        onChange={(e) =>
                          handleItemChange(index, 'discountValue', Number(e.target.value) || 0)
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs font-medium text-foreground mb-1">GST %</div>
                      <Input
                        type="number"
                        value={item.gstRate}
                        onChange={(e) =>
                          handleItemChange(index, 'gstRate', Number(e.target.value) || 0)
                        }
                      />
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleRemoveItem(item.itemId)}
                    className="mt-2 self-start"
                  >
                    Remove
                  </Button>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Totals */}
      <Card>
        <CardHeader>
          <CardTitle>Financial Summary (backend-calculated)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading && <p className="text-sm text-muted-foreground">Calculating…</p>}
          {totals ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <div className="border rounded p-2">
                <div className="text-xs text-muted-foreground">Subtotal</div>
                <div className="font-medium">{totals.subtotal}</div>
              </div>
              <div className="border rounded p-2">
                <div className="text-xs text-muted-foreground">Discount</div>
                <div className="font-medium">{totals.discount}</div>
              </div>
              <div className="border rounded p-2">
                <div className="text-xs text-muted-foreground">Taxable Value</div>
                <div className="font-medium">{totals.taxableValue}</div>
              </div>
              <div className="border rounded p-2">
                <div className="text-xs text-muted-foreground">CGST</div>
                <div className="font-medium">{totals.cgst}</div>
              </div>
              <div className="border rounded p-2">
                <div className="text-xs text-muted-foreground">SGST</div>
                <div className="font-medium">{totals.sgst}</div>
              </div>
              <div className="border rounded p-2">
                <div className="text-xs text-muted-foreground">IGST</div>
                <div className="font-medium">{totals.igst}</div>
              </div>
              <div className="border rounded p-2">
                <div className="text-xs text-muted-foreground">Grand Total</div>
                <div className="font-semibold">{totals.grandTotal}</div>
              </div>
              <div className="border rounded p-2 col-span-3 sm:col-span-1">
                <div className="text-xs text-muted-foreground">Amount in Words</div>
                <div className="font-medium italic">{totals.amountInWords}</div>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {calculated && (
        <div className="flex gap-3">
          <Button
            onClick={handleCalculate}
            disabled={loading}
            variant="outline"
          >
            Recalculate
          </Button>
          <Button
            onClick={handleIssue}
            disabled={loading || !!issued || !documentLoaded}
            className="bg-primary text-white"
          >
            Issue Document
          </Button>
          {issued && (
            <div className="flex items-center gap-2 rounded-md border border-green/30 bg-green/10 px-3 py-2 text-sm text-green-900">
              Issued: <b>{issued.documentNumber}</b> ({issued.financialYear})
            </div>
          )}
        </div>
      )}

      {/* PDF generation panel (only after issue) */}
      {issued && (
        <Card>
          <CardHeader>
            <CardTitle>Generate PDF</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              onClick={handleGeneratePdf}
              disabled={pdfLoading || !!pdfJob}
              className="w-full"
            >
              {pdfLoading ? 'Generating…' : 'Generate PDF'}
            </Button>

            {pdfJob && (
              <div className="space-y-2">
                <div className="text-xs font-medium text-foreground mb-1">
                  PDF Generation Status
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-1 rounded text-xs font-medium ${
                      pdfJob.status === 'COMPLETED'
                        ? 'bg-green/10 text-green-800'
                        : pdfJob.status === 'FAILED'
                        ? 'bg-destructive/10 text-destructive'
                        : 'bg-muted/50 text-muted-foreground'
                    }`}
                  >
                    {pdfJob.status}
                  </span>
                  {pdfJob.status === 'FAILED' && pdfJob.sanitizedErrorMessage && (
                    <span className="text-xs text-destructive">
                      {pdfJob.sanitizedErrorMessage}
                    </span>
                  )}
                </div>

                {pdfJob.status === 'COMPLETED' && downloadUrl && (
                  <Button
                    onClick={handleDownloadPdf}
                    className="w-full bg-green-600 text-white hover:bg-green-700"
                  >
                    Download PDF
                  </Button>
                )}

                {pdfJob.status === 'FAILED' && (
                  <Button
                    onClick={handleRetryPdf}
                    disabled={pdfLoading}
                    variant="outline"
                    size="sm"
                  >
                    Retry
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </main>
  );
}
