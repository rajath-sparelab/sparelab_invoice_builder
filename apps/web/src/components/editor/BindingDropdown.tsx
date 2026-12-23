'use client';

import { useMemo, useState } from 'react';
import { BindingSchema } from '@sparelab/contracts/src/schemas/template-config';

export type BindingOption = { label: string; value: string; category: string };

/**
 * Predefined dynamic data bindings available for template blocks.
 * Each binding is stored as a {{fieldName}} reference (validated by BindingSchema)
 * rather than a hardcoded value, keeping configurations free of executable content.
 */
export const PREDEFINED_BINDINGS: BindingOption[] = [
  { label: 'Document number', value: '{{documentNumber}}', category: 'Document' },
  { label: 'Document date', value: '{{documentDate}}', category: 'Document' },
  { label: 'Title', value: '{{title}}', category: 'Document' },
  { label: 'Seller name', value: '{{seller.name}}', category: 'Company' },
  { label: 'Seller address', value: '{{seller.address}}', category: 'Company' },
  { label: 'Seller GSTIN', value: '{{seller.gstin}}', category: 'Company' },
  { label: 'Customer name', value: '{{customer.name}}', category: 'Customer' },
  { label: 'Customer address', value: '{{customer.address}}', category: 'Customer' },
  { label: 'Customer GSTIN', value: '{{customer.gstin}}', category: 'Customer' },
  { label: 'Items (repeat)', value: '{{items}}', category: 'Line items' },
  { label: 'Item name', value: '{{item}}', category: 'Line items' },
  { label: 'Quantity', value: '{{quantity}}', category: 'Line items' },
  { label: 'Unit price', value: '{{unitPrice}}', category: 'Line items' },
  { label: 'Taxable amount', value: '{{taxableAmount}}', category: 'Line items' },
  { label: 'Total amount', value: '{{totalAmount}}', category: 'Line items' },
  { label: 'Subtotal', value: '{{subtotal}}', category: 'Financial' },
  { label: 'Tax', value: '{{tax}}', category: 'Financial' },
  { label: 'Grand total', value: '{{total}}', category: 'Financial' },
  { label: 'Amount in words', value: '{{amountInWords}}', category: 'Financial' },
];

/**
 * Validates that a binding value conforms to the BindingSchema format.
 */
export function isValidBinding(value: string): boolean {
  return BindingSchema.safeParse(value).success;
}

interface BindingDropdownProps {
  value: string | undefined;
  onChange: (_value: string | undefined) => void;
  disabled?: boolean;
  options?: BindingOption[];
}

/**
 * Dropdown of dynamic data bindings. Includes predefined system bindings and
 * any custom bindings passed by the editor (e.g. template-defined fields).
 */
export function BindingDropdown({
  value,
  onChange,
  disabled = false,
  options,
}: BindingDropdownProps) {
  const [query, setQuery] = useState('');
  const all = options && options.length > 0 ? options : PREDEFINED_BINDINGS;
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter((b) => b.label.toLowerCase().includes(q) || b.value.toLowerCase().includes(q) || b.category.toLowerCase().includes(q));
  }, [all, query]);
  const categories = useMemo(() => [...new Set(filtered.map((b) => b.category))], [filtered]);

  return (
    <div className="space-y-2">
      <label className="text-xs font-medium text-foreground">Dynamic binding</label>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search fields..."
        className="h-8 w-full rounded-lg border border-input bg-background px-2 py-1 text-xs"
        disabled={disabled}
      />
      <select
        disabled={disabled}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value === '' ? undefined : e.target.value)}
        className="h-9 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50 disabled:pointer-events-none"
      >
        <option value="">None</option>
        {categories.map((cat) => (
          <optgroup key={cat} label={cat}>
            {filtered.filter((b) => b.category === cat).map((binding) => (
              <option key={`${cat}-${binding.value}`} value={binding.value}>
                {binding.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      {value && !all.some((b) => b.value === value) && (
        <p className="text-[11px] text-amber-700">Custom field binding selected</p>
      )}
    </div>
  );
}

export type { Binding } from '@sparelab/contracts/src/schemas/template-config';
