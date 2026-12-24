import type { Hsv, Rgba } from './types';

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function toHex2(n: number): string {
  return clampByte(n).toString(16).toUpperCase().padStart(2, '0');
}

export function normalizeHex6(hex: string, fallback = '#000000'): string {
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    const r = clean[0] + clean[0];
    const g = clean[1] + clean[1];
    const b = clean[2] + clean[2];
    return `#${r}${g}${b}`.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `#${clean.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{8}$/.test(clean)) {
    return `#${clean.slice(0, 6).toUpperCase()}`;
  }
  return fallback;
}

export function isValidColorHex(hex: string): boolean {
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(hex.trim());
}

/**
 * Parse Android color string (#RGB, #RRGGBB, or #AARRGGBB).
 */
export function parseArgb(value: string): Rgba | null {
  const s = value.trim();
  if (/^\d+$/.test(s)) {
    const num = Number(s) >>> 0;
    return {
      a: (num >>> 24) & 0xff,
      r: (num >>> 16) & 0xff,
      g: (num >>> 8) & 0xff,
      b: num & 0xff,
    };
  }
  const h = s.replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(h)) {
    return {
      r: parseInt(h[0] + h[0], 16),
      g: parseInt(h[1] + h[1], 16),
      b: parseInt(h[2] + h[2], 16),
      a: 255,
    };
  }
  if (/^[0-9a-fA-F]{6}$/.test(h)) {
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: 255,
    };
  }
  if (/^[0-9a-fA-F]{8}$/.test(h)) {
    return {
      a: parseInt(h.slice(0, 2), 16),
      r: parseInt(h.slice(2, 4), 16),
      g: parseInt(h.slice(4, 6), 16),
      b: parseInt(h.slice(6, 8), 16),
    };
  }
  return null;
}

/**
 * Parse Telegram Desktop color string (#RGB, #RRGGBB, or #RRGGBBAA).
 */
export function parseRgba(value: string): Rgba | null {
  const h = value.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(h)) {
    return {
      r: parseInt(h[0] + h[0], 16),
      g: parseInt(h[1] + h[1], 16),
      b: parseInt(h[2] + h[2], 16),
      a: 255,
    };
  }
  if (/^[0-9a-fA-F]{6}$/.test(h)) {
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: 255,
    };
  }
  if (/^[0-9a-fA-F]{8}$/.test(h)) {
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: parseInt(h.slice(6, 8), 16),
    };
  }
  return null;
}

/** Format for Telegram Android (.attheme): #RRGGBB if opaque, else #AARRGGBB */
export function formatArgb(c: Rgba): string {
  const rgb = `${toHex2(c.r)}${toHex2(c.g)}${toHex2(c.b)}`;
  if (clampByte(c.a) >= 255) return `#${rgb}`;
  return `#${toHex2(c.a)}${rgb}`;
}

/** Format for Telegram Desktop (.tdesktop-theme): #RRGGBB if opaque, else #RRGGBBAA */
export function formatRgba(c: Rgba): string {
  const rgb = `${toHex2(c.r)}${toHex2(c.g)}${toHex2(c.b)}`;
  if (clampByte(c.a) >= 255) return `#${rgb}`;
  return `#${rgb}${toHex2(c.a)}`;
}

/** Format RGB to CSS rgba() or hex string */
export function toCssColor(c: Rgba): string {
  if (c.a >= 255) return `rgb(${clampByte(c.r)}, ${clampByte(c.g)}, ${clampByte(c.b)})`;
  return `rgba(${clampByte(c.r)}, ${clampByte(c.g)}, ${clampByte(c.b)}, ${(Math.max(0, Math.min(255, c.a)) / 255).toFixed(3)})`;
}

export function argbToCss(value: string): string {
  const c = parseArgb(value);
  return c ? toCssColor(c) : value;
}

export function rgbaToCss(value: string): string {
  const c = parseRgba(value);
  return c ? toCssColor(c) : value;
}

export function hexWithArgbAlpha(hex6: string, alphaHex2: string): string {
  const base = normalizeHex6(hex6).slice(1);
  return `#${alphaHex2.toUpperCase()}${base}`;
}

export function hexWithRgbaAlpha(hex6: string, alphaHex2: string): string {
  const base = normalizeHex6(hex6).slice(1);
  return `#${base}${alphaHex2.toUpperCase()}`;
}

export function rgbToHex6(r: number, g: number, b: number): string {
  return `#${toHex2(r)}${toHex2(g)}${toHex2(b)}`;
}

export function rgbToHsv(r: number, g: number, b: number): Hsv {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : d / max;
  const v = max;
  return { h, s, v };
}

export function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.max(0, Math.min(1, s));
  const vv = Math.max(0, Math.min(1, v));
  const c = vv * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = vv - c;

  let rn = 0;
  let gn = 0;
  let bn = 0;
  if (hh < 60) [rn, gn, bn] = [c, x, 0];
  else if (hh < 120) [rn, gn, bn] = [x, c, 0];
  else if (hh < 180) [rn, gn, bn] = [0, c, x];
  else if (hh < 240) [rn, gn, bn] = [0, x, c];
  else if (hh < 300) [rn, gn, bn] = [x, 0, c];
  else [rn, gn, bn] = [c, 0, x];

  return {
    r: clampByte((rn + m) * 255),
    g: clampByte((gn + m) * 255),
    b: clampByte((bn + m) * 255),
  };
}

export function hexToHsv(hex: string): Hsv {
  const c = parseRgba(hex) ?? { r: 0, g: 0, b: 0, a: 255 };
  return rgbToHsv(c.r, c.g, c.b);
}

export function hsvToHex6(h: number, s: number, v: number): string {
  const { r, g, b } = hsvToRgb(h, s, v);
  return rgbToHex6(r, g, b);
}

export function compositeOver(fg: Rgba, bg: Rgba): Rgba {
  const a = Math.max(0, Math.min(255, fg.a)) / 255;
  return {
    r: clampByte(fg.r * a + bg.r * (1 - a)),
    g: clampByte(fg.g * a + bg.g * (1 - a)),
    b: clampByte(fg.b * a + bg.b * (1 - a)),
    a: 255,
  };
}

export function compositeArgbOver(fgArgb: string, bgHex: string): string {
  const fg = parseArgb(fgArgb);
  const bg = parseArgb(bgHex);
  if (!fg || !bg) return normalizeHex6(bgHex);
  return formatArgb(compositeOver(fg, bg));
}

export function compositeRgbaOver(fgRgba: string, bgHex: string): string {
  const fg = parseRgba(fgRgba);
  const bg = parseRgba(bgHex);
  if (!fg || !bg) return normalizeHex6(bgHex);
  return formatRgba(compositeOver(fg, bg));
}

export function mixHex(hexA: string, hexB: string, ratioB: number): string {
  const a = parseRgba(hexA) ?? { r: 0, g: 0, b: 0, a: 255 };
  const b = parseRgba(hexB) ?? { r: 255, g: 255, b: 255, a: 255 };
  const t = Math.max(0, Math.min(1, ratioB));
  return rgbToHex6(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t);
}

function srgbChannelToLinear(ch: number): number {
  const c = ch / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(rgb: Pick<Rgba, 'r' | 'g' | 'b'>): number {
  return (
    0.2126 * srgbChannelToLinear(rgb.r) +
    0.7152 * srgbChannelToLinear(rgb.g) +
    0.0722 * srgbChannelToLinear(rgb.b)
  );
}

export function luminanceHex(hex: string, format: 'argb' | 'rgba' = 'rgba'): number {
  const c = format === 'argb' ? parseArgb(hex) : parseRgba(hex);
  if (!c) return 0;
  return relativeLuminance(c);
}

export function contrastRatio(hexA: string, hexB: string, format: 'argb' | 'rgba' = 'rgba'): number {
  const cA = format === 'argb' ? parseArgb(hexA) : parseRgba(hexA);
  const cB = format === 'argb' ? parseArgb(hexB) : parseRgba(hexB);
  if (!cA || !cB) return 1;
  const effA = cA.a < 255 ? compositeOver(cA, cB) : cA;
  const lA = relativeLuminance(effA);
  const lB = relativeLuminance(cB);
  const light = Math.max(lA, lB);
  const dark = Math.min(lA, lB);
  return Math.round(((light + 0.05) / (dark + 0.05)) * 100) / 100;
}

/**
 * Find HSV value `v` such that luminance of hsvToRgb(h, s, v) (optionally alpha-composited over base)
 * matches `targetLum`. Mirrors `cari_value` from Hermes build_desktop.py.
 */
export function findValueForLuminance(
  h: number,
  s: number,
  targetLum: number,
  alphaByte = 255,
  base: Pick<Rgba, 'r' | 'g' | 'b'> = { r: 23, g: 18, b: 38 },
): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) / 2;
    let c: Rgba = { ...hsvToRgb(h, s, mid), a: alphaByte };
    if (alphaByte < 255) {
      c = compositeOver(c, { ...base, a: 255 });
    }
    if (relativeLuminance(c) < targetLum) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * Adjusts foreground color brightness (preserving hue) until WCAG contrast ratio against bgHex >= minRatio.
 */
export function adjustForContrast(
  fgHex: string,
  bgHex: string,
  minRatio = 4.65,
  preferDirection?: 'lighter' | 'darker',
): string {
  const cleanFg = normalizeHex6(fgHex);
  const cleanBg = normalizeHex6(bgHex);
  if (contrastRatio(cleanFg, cleanBg) >= minRatio) return cleanFg;

  const bgLum = luminanceHex(cleanBg);
  const { h, s, v } = hexToHsv(cleanFg);

  const tryLighter = (): string => {
    let best = '#FFFFFF';
    let bestS = s;
    let lo = v;
    let hi = 1;
    // First search value up to 1
    if (contrastRatio(hsvToHex6(h, s, 1), cleanBg) >= minRatio) {
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        const cand = hsvToHex6(h, s, mid);
        if (contrastRatio(cand, cleanBg) >= minRatio) {
          best = cand;
          hi = mid;
        } else {
          lo = mid;
        }
      }
      return best;
    }
    // Then reduce saturation toward white while preserving hue
    let sLo = 0;
    let sHi = s;
    for (let i = 0; i < 24; i++) {
      const midS = (sLo + sHi) / 2;
      const cand = hsvToHex6(h, midS, 1);
      if (contrastRatio(cand, cleanBg) >= minRatio) {
        best = cand;
        bestS = midS;
        sLo = midS;
      } else {
        sHi = midS;
      }
    }
    return bestS >= 0 ? best : '#FFFFFF';
  };

  const tryDarker = (): string => {
    let best = '#120E14';
    let lo = 0;
    let hi = v;
    if (contrastRatio(hsvToHex6(h, s, 0), cleanBg) >= minRatio) {
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        const cand = hsvToHex6(h, s, mid);
        if (contrastRatio(cand, cleanBg) >= minRatio) {
          best = cand;
          lo = mid;
        } else {
          hi = mid;
        }
      }
      return best;
    }
    return best;
  };

  if (preferDirection === 'lighter') return tryLighter();
  if (preferDirection === 'darker') return tryDarker();

  // WCAG crossover where black and white have equal contrast (~4.58:1) is L ≈ 0.179.
  return bgLum < 0.18 ? tryLighter() : tryDarker();
}
