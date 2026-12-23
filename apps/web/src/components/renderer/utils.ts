import type { BlockStyle } from '@sparelab/contracts';

type Unit = 'px'|'pt'|'mm'|'in';
const factorFor = (unit: Unit) => unit === 'pt' ? (96/72) : unit === 'mm' ? (96/25.4) : unit === 'in' ? 96 : 1;

/**
 * Convert a validated `BlockStyle` record into React inline CSS properties.
 * Numeric spatial values are interpreted in the template's unit (default px).
 */
export function toStyle(style: BlockStyle | undefined, unit: Unit = 'px'): React.CSSProperties {
  if (!style) return {};
  const f = factorFor(unit);
  const css: React.CSSProperties = {};
  const hasPos = (style as any).position === 'absolute' || (style as any).x !== undefined || (style as any).y !== undefined;

  for (const [key, value] of Object.entries(style)) {
    if (value === undefined || value === null) continue;
    if (key === 'x' || key === 'y') continue;

    switch (key) {
      case 'fontSize':
      case 'letterSpacing':
      case 'padding':
      case 'paddingTop':
      case 'paddingRight':
      case 'paddingBottom':
      case 'paddingLeft':
      case 'margin':
      case 'marginTop':
      case 'marginRight':
      case 'marginBottom':
      case 'marginLeft':
      case 'borderWidth':
      case 'borderRadius':
      case 'width':
      case 'height':
      case 'maxWidth':
      case 'minWidth':
      case 'minHeight':
      case 'gap':
      case 'top':
      case 'left':
      case 'right':
      case 'bottom':
        (css as any)[key] = typeof value === 'number' ? `${value * f}px` : (value as any);
        break;
      case 'lineHeight':
        if (typeof value === 'number') {
          (css as any).lineHeight = value > 10 ? `${value * f}px` : value;
        } else {
          (css as any).lineHeight = value as any;
        }
        break;
      case 'opacity':
        css.opacity = typeof value === 'number' ? value : Number(value) || undefined;
        break;
      case 'fontWeight':
        css.fontWeight = (value as any);
        break;
      default:
        (css as any)[key] = value as any;
        break;
    }
  }
  if (hasPos) {
    if ((style as any).position === undefined) (css as any).position = 'absolute';
    if (typeof (style as any).x === 'number') (css as any).left = `${(style as any).x * f}px`;
    if (typeof (style as any).y === 'number') (css as any).top = `${(style as any).y * f}px`;
  }
  return css;
}
