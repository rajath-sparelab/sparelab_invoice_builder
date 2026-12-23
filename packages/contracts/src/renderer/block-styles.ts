import type { JsonValue } from '../schemas/document-data';

const PX_STYLE_KEYS = new Set([
  'fontSize','letterSpacing','padding','paddingTop','paddingRight','paddingBottom','paddingLeft',
  'margin','marginTop','marginRight','marginBottom','marginLeft','borderWidth','borderRadius',
  'width','height','maxWidth','minWidth','minHeight','gap','top','left','right','bottom','x','y'
]);
const PASS_THROUGH = new Set([
  'display','flexDirection','justifyContent','alignItems','textAlign','textDecoration','fontStyle',
  'borderStyle','border','borderTop','borderRight','borderBottom','borderLeft','borderColor',
  'pageBreakBefore','pageBreakAfter','position','verticalAlign','whiteSpace','overflow','wordBreak',
  'backgroundColor','color','fontFamily','fontWeight','zIndex'
]);

/**
 * Escape a value for safe interpolation into an HTML style attribute.
 */
function escapeStyle(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Convert a validated BlockStyle record into a CSS attribute string.
 * Only whitelisted, scalar-safe values are emitted.
 * The result is HTML-escaped so it is safe to interpolate into `style="..."`.
 */
export function blockToStyle(
  style: Record<string, JsonValue> | undefined,
  unit: 'px'|'pt'|'mm'|'in' = 'px',
): string {
  if (!style) return '';
  const factor = unit === 'pt' ? (96/72) : unit === 'mm' ? (96/25.4) : unit === 'in' ? 96 : 1;
  const parts: string[] = [];
  const hasPos = style.position === 'absolute' || style.x !== undefined || style.y !== undefined;
  for (const [key, value] of Object.entries(style)) {
    if (value === undefined || value === null) continue;
    if (key === 'x' || key === 'y') continue; // mapped below
    if (key === 'lineHeight') {
      if (typeof value === 'number') {
        const v = value > 10 ? `${value}px` : String(value);
        parts.push(`line-height:${v};`);
      } else {
        parts.push(`line-height:${String(value)};`);
      }
      continue;
    }
    if (key === 'opacity') {
      parts.push(`opacity:${typeof value === 'number' ? value : Number(value) || 1};`);
      continue;
    }
    if (PX_STYLE_KEYS.has(key) && typeof value === 'number') {
      const scaled = (key === 'lineHeight') ? value : value * factor;
      parts.push(`${kebabCase(key)}:${scaled}px;`);
      continue;
    }
    if (PASS_THROUGH.has(key) || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      parts.push(`${kebabCase(key)}:${escapeStyle(String(value))};`);
    }
  }
  if (hasPos) {
    if (style.position === undefined) parts.push('position:absolute;');
    if (style.x !== undefined && typeof style.x === 'number') parts.push(`left:${style.x * factor}px;`);
    if (style.y !== undefined && typeof style.y === 'number') parts.push(`top:${style.y * factor}px;`);
  }
  return parts.join('');
}

function kebabCase(s: string): string {
  return s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}
