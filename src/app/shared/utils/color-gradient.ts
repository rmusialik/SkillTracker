import { SkillLevel } from '../../core/models/skill.model';

export interface GradientPreset {
  id: string;
  label: string;
  lowColor: string;
  highColor: string;
  midpoint?: number;
}

export const GRADIENT_PRESETS: GradientPreset[] = [
  {
    id: 'default',
    label: 'Default (Slate → Blue)',
    lowColor: '#f1f5f9',
    highColor: '#2563eb',
  },
  {
    id: 'blue-orange',
    label: 'Deuteranopia / Protanopia Safe (Ice → Orange)',
    lowColor: '#eff6ff',
    highColor: '#c2410c',
  },
  {
    id: 'teal-purple',
    label: 'Tritanopia Safe (Mint → Purple)',
    lowColor: '#f0fdfa',
    highColor: '#6b21a8',
  },
  {
    id: 'grayscale',
    label: 'High-Contrast Grayscale',
    lowColor: '#f8fafc',
    highColor: '#0f172a',
  },
];

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function parseHex(hex: string): Rgb {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) {
    return { r: 241, g: 245, b: 249 };
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function toHex({ r, g, b }: Rgb): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return '#' + [clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

/**
 * Computes WCAG relative luminance and returns a high-contrast foreground color.
 */
export function contrastTextColor(bgHex: string): '#0f172a' | '#ffffff' {
  const { r, g, b } = parseHex(bgHex);
  const linearize = (channel: number) => {
    const srgb = channel / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
  return luminance > 0.36 ? '#0f172a' : '#ffffff';
}

export function interpolateSkillColor(
  level: SkillLevel,
  lowHex: string,
  highHex: string,
  midpoint = 50,
): { background: string; color: '#0f172a' | '#ffffff' } {
  const low = parseHex(lowHex);
  const high = parseHex(highHex);
  const x = level / 10;
  const clampedMid = Math.max(0, Math.min(100, midpoint));
  let t: number;
  if (x <= 0) {
    t = 0;
  } else if (x >= 1) {
    t = 1;
  } else if (clampedMid <= 0) {
    t = 1;
  } else if (clampedMid >= 100) {
    t = 0;
  } else {
    t = x ** (Math.log(0.5) / Math.log(clampedMid / 100));
  }

  const background = toHex({
    r: low.r + (high.r - low.r) * t,
    g: low.g + (high.g - low.g) * t,
    b: low.b + (high.b - low.b) * t,
  });

  return {
    background,
    color: contrastTextColor(background),
  };
}
