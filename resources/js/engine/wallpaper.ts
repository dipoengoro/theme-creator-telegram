import { mixHex, parseRgba } from './color';
import type { ThemeMode, ThemePalette } from './types';

export interface ProcessedWallpaper {
    bytes: Uint8Array;
    dataUrl: string;
    width: number;
    height: number;
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
    const base64 = dataUrl.split(',')[1] ?? '';
    const bin = atob(base64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
        out[i] = bin.charCodeAt(i);
    }
    return out;
}

/**
 * Generates a vibrant, multi-tone procedural wallpaper with flowing aurora ribbons
 * and geometric sparkle accents so extracted palette swatches show clear visual depth.
 */
export function generateProceduralWallpaperCanvas(
    palette: ThemePalette,
    mode: ThemeMode,
    width = 720,
    height = 1280,
): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    const isLight = mode === 'light';
    const c1 = isLight ? mixHex(palette.bgList, palette.bgWindow, 0.5) : mixHex(palette.bgList, '#05040A', 0.25);
    const c2 = isLight ? mixHex(palette.bgSurface, palette.outBubble, 0.45) : mixHex(palette.bgWindow, palette.outBubble, 0.35);
    const c3 = isLight ? mixHex(palette.outBubble, palette.accentSoft, 0.35) : mixHex(palette.bgSurface2, palette.secondary, 0.28);

    const grad = ctx.createLinearGradient(0, 0, width * 0.85, height);
    grad.addColorStop(0, c1);
    grad.addColorStop(0.48, c2);
    grad.addColorStop(1, c3);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Rich aurora/bokeh color clouds so extracted swatches span dark, mid, and accent hues
    const orbs = [
        { x: 0.14, y: 0.18, r: 0.42, color: palette.accent, alpha: isLight ? 0.34 : 0.42 },
        { x: 0.86, y: 0.26, r: 0.40, color: palette.secondary, alpha: isLight ? 0.32 : 0.38 },
        { x: 0.22, y: 0.72, r: 0.46, color: palette.outBubble, alpha: isLight ? 0.42 : 0.48 },
        { x: 0.82, y: 0.82, r: 0.44, color: palette.accentSoft, alpha: isLight ? 0.34 : 0.32 },
        { x: 0.52, y: 0.48, r: 0.26, color: palette.accentDeep, alpha: isLight ? 0.16 : 0.26 },
    ];

    for (const orb of orbs) {
        const rgb = parseRgba(orb.color) ?? { r: 235, g: 129, b: 170, a: 255 };
        const cx = orb.x * width;
        const cy = orb.y * height;
        const radius = orb.r * Math.max(width, height);
        const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        rg.addColorStop(0, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${orb.alpha})`);
        rg.addColorStop(0.55, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${(orb.alpha * 0.42).toFixed(3)})`);
        rg.addColorStop(1, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0)`);
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, width, height);
    }

    // Flowing curved light ribbons
    const ribbonColors = [palette.accentSoft, palette.secondary, palette.accent];
    ribbonColors.forEach((hex, idx) => {
        const rgb = parseRgba(hex) ?? { r: 255, g: 180, b: 210, a: 255 };
        ctx.save();
        ctx.beginPath();
        const yBase = height * (0.24 + idx * 0.26);
        ctx.moveTo(-40, yBase);
        ctx.bezierCurveTo(
            width * 0.32,
            yBase - 140 + idx * 35,
            width * 0.68,
            yBase + 160 - idx * 30,
            width + 40,
            yBase - 40,
        );
        ctx.lineTo(width + 40, yBase + 90);
        ctx.bezierCurveTo(
            width * 0.65,
            yBase + 250 - idx * 25,
            width * 0.30,
            yBase - 40 + idx * 30,
            -40,
            yBase + 110,
        );
        ctx.closePath();
        ctx.fillStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${isLight ? 0.14 : 0.12})`;
        ctx.fill();
        ctx.restore();
    });

    // Subtle diamond/star motif lattice
    const motifRgb = parseRgba(isLight ? palette.accent : palette.accentSoft) ?? { r: 220, g: 160, b: 220, a: 255 };
    ctx.strokeStyle = `rgba(${motifRgb.r}, ${motifRgb.g}, ${motifRgb.b}, ${isLight ? 0.18 : 0.14})`;
    ctx.lineWidth = 1.6;
    const step = 104;
    for (let y = 36; y < height; y += step) {
        const offsetX = (Math.floor(y / step) % 2) * (step / 2);
        for (let x = -step + offsetX; x < width + step; x += step) {
            ctx.beginPath();
            ctx.moveTo(x, y - 13);
            ctx.quadraticCurveTo(x + 5, y - 5, x + 13, y);
            ctx.quadraticCurveTo(x + 5, y + 5, x, y + 13);
            ctx.quadraticCurveTo(x - 5, y + 5, x - 13, y);
            ctx.quadraticCurveTo(x - 5, y - 5, x, y - 13);
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(x + step / 2, y + step / 2, 2.8, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${motifRgb.r}, ${motifRgb.g}, ${motifRgb.b}, ${isLight ? 0.24 : 0.18})`;
            ctx.fill();
        }
    }

    return canvas;
}

export function processWallpaperSource(
    source: HTMLImageElement | HTMLCanvasElement,
    brightness: number,
    washColor: string,
    washAlpha: number,
): ProcessedWallpaper {
    const srcW = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
    const srcH = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
    const maxH = 1600;
    const scale = srcH > maxH ? maxH / srcH : 1;
    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        return { bytes: new Uint8Array(), dataUrl: '', width: w, height: h };
    }

    ctx.filter = `brightness(${Math.max(0.2, Math.min(1.5, brightness)).toFixed(2)}) saturate(1.06)`;
    ctx.drawImage(source, 0, 0, w, h);
    ctx.filter = 'none';

    if (washAlpha > 0.005) {
        const wash = parseRgba(washColor) ?? { r: 255, g: 250, b: 246, a: 255 };
        ctx.fillStyle = `rgba(${wash.r}, ${wash.g}, ${wash.b}, ${Math.max(0, Math.min(0.9, washAlpha)).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
    }

    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const bytes = dataUrlToBytes(dataUrl);
    return { bytes, dataUrl, width: w, height: h };
}

export function loadImageFromFile(file: File): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(url);
            resolve(img);
        };
        img.onerror = (err) => {
            URL.revokeObjectURL(url);
            reject(err);
        };
        img.src = url;
    });
}

export function getImageDataFromSource(source: HTMLImageElement | HTMLCanvasElement): ImageData | null {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 260;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(source, 0, 0, 160, 260);
    return ctx.getImageData(0, 0, 160, 260);
}
