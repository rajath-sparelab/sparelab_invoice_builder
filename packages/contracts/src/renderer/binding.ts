import type { DocumentData, JsonValue } from '../schemas/document-data';
import type { Binding } from '../schemas/template-config';

const BINDING_REGEX = /^{{\s*([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)\s*}}$/;
const INLINE_BINDING_REGEX = /{{\s*([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)\s*}}/g;

/**
 * Extract the dotted data path from a `{{path}}` binding, e.g. "{{customer.name}}" -> "customer.name".
 * Returns null when the value is not a valid binding.
 */
export function getBindingPath(binding: string): string | null {
  const match = BINDING_REGEX.exec(binding);
  if (!match) return null;
  return match[1];
}

/**
 * Resolve a dotted path against a document data object, returning the value at that path
 * or undefined when any segment is missing. Only plain property access is performed — no
 * property is looked up on Object.prototype, and no code is ever executed.
 *
 * Supported top-level field groups (documented conventions):
 *   - document: documentNumber, documentDate, title, ...
 *   - party: sellerName, sellerAddress, customerName, customerAddress (nested under seller / customer)
 *   - lineItem: quantity, unitPrice, taxableAmount, totalAmount (used inside a repeating collection)
 * The resolver itself is agnostic to field names; it just walks the dotted path.
 */
function getByPath(data: unknown, path: string): JsonValue | undefined {
  let current: unknown = data;
  for (const segment of path.split('.')) {
    if (current === null || current === undefined || typeof current !== 'object') {
      return undefined;
    }
    if (
      segment === '__proto__' ||
      segment === 'constructor' ||
      segment === 'prototype'
    ) {
      return undefined;
    }
    if (!Object.prototype.hasOwnProperty.call(current, segment)) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[segment];
  }
  return current as JsonValue | undefined;
}

const ALIASES: Record<string, string[]> = {
  'seller.name': ['company.name', 'supplier.name'],
  'seller.address': ['company.address', 'supplier.address'],
  'seller.gstin': ['company.gstin', 'supplier.gstin'],
  'seller.contact': ['company.phone', 'supplier.phone', 'company.contact'],
  'seller.email': ['company.email', 'supplier.email'],
  'seller.logoUrl': ['company.logo', 'seller.logo', 'company.logoUrl'],
  'customer.name': ['buyer.name', 'billTo.name'],
  'customer.billingAddress': ['buyer.billingAddress', 'buyer.address', 'billingAddress', 'billTo.address'],
  'customer.shippingAddress': ['buyer.shippingAddress', 'shippingAddress', 'shipTo.address'],
  'customer.gstin': ['buyer.gstin', 'billTo.gstin'],
  'customer.contact': ['buyer.phone', 'customer.phone', 'billTo.phone'],
  'document.number': ['documentNumber', 'invoiceNumber'],
  'document.date': ['documentDate', 'invoiceDate', 'issueDate'],
  'document.dueDate': ['dueDate'],
  'document.placeOfSupply': ['placeOfSupply.state', 'placeOfSupply'],
  'document.state': ['placeOfSupply.state', 'supplier.state', 'seller.state'],
  'document.stateCode': ['placeOfSupply.stateCode', 'supplier.stateCode', 'seller.stateCode'],
  'document.reverseCharge': ['reverseCharge'],
  'totals.grossSubtotal': ['subtotal', 'grossSubtotal'],
  'totals.totalDiscount': ['totalDiscount', 'discount'],
  'totals.totalTaxableAmount': ['taxableValue', 'totalTaxableAmount'],
  'totals.netTaxableAmount': ['taxableValue', 'totalTaxableAmount'],
  'totals.cgst': ['cgst'],
  'totals.sgst': ['sgst'],
  'totals.igst': ['igst'],
  'totals.cgstAmount': ['cgst'],
  'totals.sgstAmount': ['sgst'],
  'totals.igstAmount': ['igst'],
  'totals.otherCharges': ['additionalCharges', 'otherCharges'],
  'totals.grandTotal': ['grandTotal', 'total'],
  'totals.amountInWords': ['amountInWords'],
  'bank.name': ['bank.bankName'],
  'bank.accountNumber': ['bank.accountNo'],
  'bank.ifsc': ['bank.ifscCode'],
  'bank.branch': ['bank.branchName'],
  'terms.footer': ['termsText', 'terms'],
  'declaration.text': ['declaration'],
  'signatory.name': ['signature.name', 'signatoryName'],
  'signatory.designation': ['signature.designation', 'signatoryDesignation'],
};

export function resolveBinding(
  data: DocumentData,
  binding: string,
): JsonValue | undefined {
  const path = getBindingPath(binding);
  if (path === null) return undefined;
  const direct = getByPath(data, path);
  if (direct !== undefined) return direct;
  for (const alt of ALIASES[path] ?? []) {
    const v = getByPath(data, alt);
    if (v !== undefined) return v;
  }
  // common item aliases when resolving against an item row
  const itemAliases: Record<string, string[]> = {
    description: ['item', 'name', 'partDescription'],
    partNumber: ['sku', 'itemCode'],
    hsnSac: ['hsn', 'hsnCode', 'sac'],
    quantity: ['qty'],
    rate: ['unitPrice', 'price'],
    discount: ['discountAmount', 'discountValue'],
    taxableAmount: ['taxableValue', 'netTaxableAmount'],
    gstPercent: ['gstRate', 'taxRate'],
    taxAmount: ['gstAmount'],
    totalAmount: ['lineTotal', 'amount', 'total'],
    slNo: ['serialNumber', 'sno', 'srNo'],
    // Precision quotation template column keys -> financial engine output keys.
    netTaxableAmount: ['taxableAmount'],
    cgstPercent: ['gstRate'],
    cgstAmount: ['cgst'],
    sgstPercent: ['gstRate'],
    sgstAmount: ['sgst'],
    igstPercent: ['gstRate'],
    igstAmount: ['igst'],
    discountPerQty: ['discountValue'],
    unitPriceAfterDiscount: ['unitPrice', 'taxableAmount'],
  };
  for (const alt of itemAliases[path] ?? []) {
    const v = getByPath(data, alt);
    if (v !== undefined) return v;
  }
  return undefined;
}

/**
 * Binding paths (and their documented aliases) that must always render as
 * currency: two decimal places with Indian currency grouping, regardless of
 * whether the underlying value is a number, a whole-number string or an
 * already formatted string.
 */
const MONEY_BINDING_PATHS = new Set<string>([
  'totals.grossSubtotal',
  'totals.totalDiscount',
  'totals.totalTaxableAmount',
  'subtotal',
  'grossSubtotal',
  'totalDiscount',
  'taxableValue',
  'totalTaxableAmount',
]);

function isMoneyBindingPath(path: string | null): boolean {
  return path !== null && MONEY_BINDING_PATHS.has(path);
}

/**
 * Format a value as currency: 2 decimal places with Indian currency grouping
 * (e.g. 17700 -> "17,700.00"). Non-numeric values are returned unchanged.
 */
function formatMoneyValue(value: string | number | boolean): string {
  if (typeof value === 'boolean') return String(value);
  let n: number;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return String(value);
    n = value;
  } else {
    const s = String(value).trim();
    if (!/^-?\d+(\.\d+)?$/.test(s)) return String(value);
    n = Number(s);
    if (!Number.isFinite(n)) return String(value);
  }
  return n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * Resolve a binding against document data, returning a display string. Missing or invalid
 * bindings resolve to an empty string so rendering never throws on incomplete data.
 */
function formatDisplayValue(value: string | number | boolean): string {
  if (typeof value === 'boolean') return String(value);
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return String(value);
    return String(value);
  }
  const s = String(value).trim();
  // Money-like numeric strings that already carry a fractional part (e.g. "9100.00"):
  // format with 2 decimals and Indian currency grouping. Whole-number / phone-like
  // strings (no decimal point) are left untouched.
  if (/^-?\d+\.\d+$/.test(s)) {
    const n = Number(s);
    if (Number.isFinite(n)) return n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  return String(value);
}

export function resolveBindingText(
  data: DocumentData,
  binding: string | undefined,
): string {
  if (!binding) return '';
  const value = resolveBinding(data, binding);
  if (value === undefined || value === null) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    const path = getBindingPath(binding);
    if (isMoneyBindingPath(path)) return formatMoneyValue(value);
    return formatDisplayValue(value);
  }
  return '';
}

/**
 * Resolve every `{{path}}` occurrence inside a text string against document
 * data. Unresolved bindings become empty strings; literal text is preserved.
 * Used by both the React preview and the server-side HTML renderer so mixed
 * static text and bindings render identically.
 */
export function resolveText(data: DocumentData, text: string | undefined): string {
  if (!text) return '';
  return text.replace(INLINE_BINDING_REGEX, (match, path: string) => {
    const value = resolveBinding(data, `{{${path}}}`);
    if (value === undefined || value === null) return '';
    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean'
    ) {
      if (isMoneyBindingPath(path)) return formatMoneyValue(value);
      return formatDisplayValue(value);
    }
    return match;
  });
}

/**
 * Resolve a table cell string against a row item. Cell strings may be:
 *   - a binding like "{{quantity}}" resolved against the item,
 *   - any other string treated as a literal value.
 * Returns undefined when the binding resolves to nothing.
 */
export function resolveCellText(
  data: DocumentData,
  cell: string,
  item: unknown,
): string | undefined {
  const bindingPath = getBindingPath(cell);
  if (bindingPath !== null) {
    const value = resolveBinding(item as DocumentData, `{{${bindingPath}}}`);
    if (value === undefined || value === null) return undefined;
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      return String(value);
    }
    return undefined;
  }
  return cell;
}
