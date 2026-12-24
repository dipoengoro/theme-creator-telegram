import type { ColorSwatch, ThemeMode, ThemePalette } from './types';
import {
  adjustForContrast,
  compositeArgbOver,
  contrastRatio,
  hexToHsv,
  hexWithArgbAlpha,
  hsvToHex6,
  luminanceHex,
  mixHex,
  rgbToHex6,
} from './color';

type Pixel = [number, number, number];

function splitBucket(pixels: Pixel[]): [Pixel[], Pixel[]] {
  let rMin = 255, rMax = 0, gMin = 255, gMax = 0, bMin = 255, bMax = 0;
  for (const [r, g, b] of pixels) {
    if (r < rMin) rMin = r;
    if (r > rMax) rMax = r;
    if (g < gMin) gMin = g;
    if (g > gMax) gMax = g;
    if (b < bMin) bMin = b;
    if (b > bMax) bMax = b;
  }
  const rRange = rMax - rMin;
  const gRange = gMax - gMin;
  const bRange = bMax - bMin;
  const channel = rRange >= gRange && rRange >= bRange ? 0 : gRange >= bRange ? 1 : 2;
  const sorted = [...pixels].sort((a, b) => a[channel] - b[channel]);
  const mid = Math.floor(sorted.length / 2);
  return [sorted.slice(0, mid), sorted.slice(mid)];
}

/**
 * Median-cut dominant color extraction mirroring `palet_dari_gambar.py`.
 */
export function extractDominantColors(imageData: ImageData, count = 6): ColorSwatch[] {
  const { data, width, height } = imageData;
  const totalPixels = width * height;
  if (totalPixels === 0) return [];

  // Downsample stride to keep quantization super fast (~6000 pixels max)
  const stride = Math.max(1, Math.floor(totalPixels / 6000));
  const pixels: Pixel[] = [];
  for (let i = 0; i < data.length; i += stride * 4) {
    if (data[i + 3] < 128) continue;
    pixels.push([data[i], data[i + 1], data[i + 2]]);
  }
  if (pixels.length === 0) return [];

  let buckets: Pixel[][] = [pixels];
  const target = Math.max(2, Math.min(12, count));
  while (buckets.length < target) {
    let bestIdx = 0;
    let bestSize = 0;
    for (let i = 0; i < buckets.length; i++) {
      if (buckets[i].length > bestSize && buckets[i].length > 1) {
        bestSize = buckets[i].length;
        bestIdx = i;
      }
    }
    if (bestSize <= 1) break;
    const [a, b] = splitBucket(buckets[bestIdx]);
    buckets.splice(bestIdx, 1, a, b);
  }

  const swatches: ColorSwatch[] = buckets
    .filter((b) => b.length > 0)
    .map((bucket) => {
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      for (const [r, g, b] of bucket) {
        rSum += r;
        gSum += g;
        bSum += b;
      }
      const r = Math.round(rSum / bucket.length);
      const g = Math.round(gSum / bucket.length);
      const b = Math.round(bSum / bucket.length);
      const hex = rgbToHex6(r, g, b);
      return {
        hex,
        ratio: bucket.length / pixels.length,
        luminance: Math.round(luminanceHex(hex) * 1000) / 1000,
        chroma: Math.max(r, g, b) - Math.min(r, g, b),
      };
    })
    .sort((a, b) => b.ratio - a.ratio);

  return swatches;
}

/**
 * Derive a cohesive dark or light ThemePalette from extracted swatches,
 * matching the rules in Hermes `telegram-android-theme` and `telegram-desktop-theme`.
 */
export function derivePaletteFromSwatches(swatches: ColorSwatch[], mode: ThemeMode): ThemePalette {
  const safeSwatches: ColorSwatch[] =
    swatches.length > 0
      ? swatches
      : [{ hex: '#B8537B', ratio: 1, luminance: 0.2, chroma: 100 }];

  const darkest = safeSwatches.reduce((a, b) => (b.luminance < a.luminance ? b : a));
  const lightest = safeSwatches.reduce((a, b) => (b.luminance > a.luminance ? b : a));
  const mostChromatic = safeSwatches.reduce((a, b) => (b.chroma > a.chroma ? b : a));

  const accentHsv = hexToHsv(mostChromatic.hex);
  const baseHsv = hexToHsv(mode === 'dark' ? darkest.hex : lightest.hex);
  const baseHue = baseHsv.s > 0.08 ? baseHsv.h : accentHsv.h;
  const accentHue = accentHsv.s > 0.12 ? accentHsv.h : (baseHue + 35) % 360;
  const secondaryHue = (accentHue + 52) % 360;

  let palette: ThemePalette;

  if (mode === 'dark') {
    const surfaceSat = Math.min(0.46, Math.max(0.24, baseHsv.s * 0.85));
    const accentSat = Math.min(0.72, Math.max(0.46, accentHsv.s));
    palette = {
      bgList: hsvToHex6(baseHue, surfaceSat, 0.11),
      bgWindow: hsvToHex6(baseHue, surfaceSat, 0.14),
      bgSurface: hsvToHex6(baseHue, surfaceSat, 0.19),
      bgSurface2: hsvToHex6(baseHue, surfaceSat, 0.24),
      bgInput: hsvToHex6(baseHue, surfaceSat, 0.25),
      line: hsvToHex6(baseHue, surfaceSat, 0.29),
      text: hsvToHex6(baseHue, 0.08, 0.96),
      textDim: hsvToHex6(baseHue, 0.22, 0.82),
      textHint: hsvToHex6(baseHue, 0.22, 0.78),
      accent: hsvToHex6(accentHue, Math.min(0.6, accentSat), 0.92),
      accentDeep: hsvToHex6(accentHue, Math.min(0.68, accentSat), 0.68),
      accentSoft: hsvToHex6(accentHue, 0.36, 0.98),
      secondary: hsvToHex6(secondaryHue, 0.38, 0.92),
      green: '#8FD9B0',
      red: '#F58AA0',
      gold: '#FFD98A',
      inBubble: hsvToHex6(baseHue, surfaceSat, 0.23),
      inBubbleSel: hsvToHex6(baseHue, surfaceSat, 0.31),
      inText: hsvToHex6(baseHue, 0.08, 0.96),
      inTextDim: hsvToHex6(baseHue, 0.16, 0.88),
      outBubble: hsvToHex6(accentHue, Math.min(0.55, accentSat * 0.9), 0.38),
      outBubbleSel: hsvToHex6(accentHue, Math.min(0.55, accentSat * 0.9), 0.46),
      outText: '#FFF3F8',
      outTextDim: hsvToHex6(accentHue, 0.15, 0.93),
      inCodeBg: hsvToHex6(secondaryHue, 0.28, 0.88),
      outCodeBg: hsvToHex6(accentHue, Math.min(0.55, accentSat * 0.9), 0.29),
      codeKeyword: hsvToHex6(accentHue, 0.48, 0.95),
      codeString: '#FFD98A',
      codeNumber: '#8FD9B0',
      codeFunction: hsvToHex6(secondaryHue, 0.36, 0.94),
      codeComment: hsvToHex6(baseHue, 0.2, 0.80),
      codeOperator: hsvToHex6(accentHue, 0.36, 0.98),
      wallpaperBrightness: 0.8,
      wallpaperWashColor: hsvToHex6(baseHue, 0.3, 0.12),
      wallpaperWashAlpha: 0,
      harmonizeAvatars: true,
      alignDesktopSurfaces: true,
    };
  } else {
    // Light mode: warm/tinted cream base + pale pastel outgoing bubble (never medium!)
    const lightBaseSat = Math.min(0.14, Math.max(0.05, accentHsv.s * 0.18));
    const accentSat = Math.min(0.72, Math.max(0.48, accentHsv.s));
    palette = {
      bgList: hsvToHex6(accentHue, lightBaseSat * 0.7, 0.99),
      bgWindow: hsvToHex6(accentHue, lightBaseSat * 0.4, 0.995),
      bgSurface: hsvToHex6(accentHue, lightBaseSat, 0.97),
      bgSurface2: hsvToHex6(accentHue, lightBaseSat * 1.4, 0.94),
      bgInput: hsvToHex6(accentHue, lightBaseSat * 0.8, 0.98),
      line: hsvToHex6(accentHue, lightBaseSat * 1.6, 0.90),
      text: hsvToHex6(accentHue, 0.42, 0.22),
      textDim: hsvToHex6(accentHue, 0.32, 0.40),
      textHint: hsvToHex6(accentHue, 0.34, 0.41),
      accent: hsvToHex6(accentHue, accentSat, 0.70),
      accentDeep: hsvToHex6(accentHue, Math.min(0.76, accentSat * 1.05), 0.56),
      accentSoft: hsvToHex6(accentHue, accentSat * 0.65, 0.90),
      secondary: hsvToHex6(secondaryHue, 0.44, 0.68),
      green: '#2A7A54',
      red: '#B0324D',
      gold: '#87570F',
      inBubble: '#FFFFFF',
      inBubbleSel: hsvToHex6(accentHue, 0.08, 0.98),
      inText: hsvToHex6(accentHue, 0.40, 0.20),
      inTextDim: hsvToHex6(accentHue, 0.32, 0.39),
      outBubble: hsvToHex6(accentHue, 0.21, 0.95), // pastel tint: dark text > 9:1 contrast
      outBubbleSel: hsvToHex6(accentHue, 0.25, 0.92),
      outText: hsvToHex6(accentHue, 0.48, 0.18),
      outTextDim: hsvToHex6(accentHue, 0.44, 0.36),
      inCodeBg: hsvToHex6(accentHue, 0.62, 0.40), // dark for light mode: used as label text!
      outCodeBg: hsvToHex6(accentHue, 0.20, 0.91),
      codeKeyword: hsvToHex6(accentHue, 0.72, 0.56),
      codeString: '#7E5210',
      codeNumber: '#1E6446',
      codeFunction: hsvToHex6(secondaryHue, 0.58, 0.54),
      codeComment: hsvToHex6(accentHue, 0.36, 0.39),
      codeOperator: hsvToHex6(accentHue, 0.66, 0.48),
      wallpaperBrightness: 1.0,
      wallpaperWashColor: '#FFFAF6',
      wallpaperWashAlpha: 0.45,
      harmonizeAvatars: true,
      alignDesktopSurfaces: true,
    };
  }

  return autoFixPaletteContrast(palette, mode);
}

/**
 * Repairs any text/accent/code-syntax pair falling below WCAG 4.5 (targets 4.7+ by default,
 * configurable via `minRatio` for Material You Medium/High contrast levels).
 */
export function autoFixPaletteContrast(
  input: ThemePalette,
  mode: ThemeMode,
  minRatio = 4.7,
): ThemePalette {
  const p: ThemePalette = { ...input };
  const min = Math.max(4.7, Math.min(7.2, minRatio));
  const textDir = mode === 'dark' ? 'lighter' : 'darker';

  // Primary & secondary text on surfaces
  p.text = adjustForContrast(p.text, p.bgWindow, min, textDir);
  p.text = adjustForContrast(p.text, p.bgList, min, textDir);
  p.text = adjustForContrast(p.text, p.bgSurface, min, textDir);
  p.textDim = adjustForContrast(p.textDim, p.bgList, min, textDir);
  p.textDim = adjustForContrast(p.textDim, p.bgSurface, min, textDir);
  p.textHint = adjustForContrast(p.textHint, p.bgWindow, min, textDir);
  p.textHint = adjustForContrast(p.textHint, p.bgSurface2, min, textDir);

  // Bubbles
  p.inText = adjustForContrast(p.inText, p.inBubble, min);
  p.inText = adjustForContrast(p.inText, p.inBubbleSel, min);
  p.inTextDim = adjustForContrast(p.inTextDim, p.inBubble, min);
  p.inTextDim = adjustForContrast(p.inTextDim, p.inBubbleSel, min);

  p.outText = adjustForContrast(p.outText, p.outBubble, min);
  p.outText = adjustForContrast(p.outText, p.outBubbleSel, min);
  p.outTextDim = adjustForContrast(p.outTextDim, p.outBubble, min);
  p.outTextDim = adjustForContrast(p.outTextDim, p.outBubbleSel, min);

  // Outgoing soft link/reply text needs contrast on outBubble
  p.accentSoft =
    mode === 'dark'
      ? adjustForContrast(p.accentSoft, p.inBubble, min, 'lighter')
      : adjustForContrast(p.accentSoft, p.bgSurface, min, 'darker');

  // Badge/button with white text: accentDeep must be dark enough for #FFFFFF >= 4.7:1
  if (contrastRatio('#FFFFFF', p.accentDeep) < min) {
    const { h, s } = hexToHsv(p.accentDeep);
    let lo = 0.05;
    let hi = 0.9;
    let best = p.accentDeep;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      const cand = hsvToHex6(h, Math.min(1, Math.max(0.35, s)), mid);
      if (contrastRatio('#FFFFFF', cand) >= min) {
        best = cand;
        lo = mid;
      } else {
        hi = mid;
      }
    }
    p.accentDeep = best;
  }

  // Code box label: chat_inCodeBackground acts as BOTH 10% tint and language label text!
  p.inCodeBg = adjustForContrast(p.inCodeBg, p.inBubble, min + 0.5, textDir);
  const inCodeBox = compositeArgbOver(hexWithArgbAlpha(p.inCodeBg, '1A'), p.inBubble);
  p.inCodeBg = adjustForContrast(p.inCodeBg, inCodeBox, min + 0.3, textDir);

  // Syntax colors over the 10% incoming code box
  p.codeKeyword = adjustForContrast(p.codeKeyword, inCodeBox, min, textDir);
  p.codeString = adjustForContrast(p.codeString, inCodeBox, min, textDir);
  p.codeNumber = adjustForContrast(p.codeNumber, inCodeBox, min, textDir);
  p.codeFunction = adjustForContrast(p.codeFunction, inCodeBox, min, textDir);
  p.codeComment = adjustForContrast(p.codeComment, inCodeBox, min, textDir);
  p.codeOperator = adjustForContrast(p.codeOperator, inCodeBox, min, textDir);

  // Ensure outgoing code box stays distinct from outText
  if (contrastRatio(p.outTextDim, p.outCodeBg) < min) {
    p.outCodeBg = mixHex(p.outBubble, mode === 'dark' ? '#000000' : '#FFFFFF', 0.22);
  }

  // Selected overlay readability (composited with alpha 0x40 over bubbles)
  const inOvlBg = compositeArgbOver(hexWithArgbAlpha(p.accent, '40'), p.inBubble);
  p.inText = adjustForContrast(p.inText, inOvlBg, min);
  const outOvlBg = compositeArgbOver(hexWithArgbAlpha(p.accentDeep, '40'), p.outBubble);
  p.outText = adjustForContrast(p.outText, outOvlBg, min);

  return p;
}
