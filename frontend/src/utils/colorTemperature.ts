/**
 * Converts color temperature in Kelvin (1000K - 10000K) to approximate RGB
 * Uses Tanner Helland's algorithm.
 */
export function kelvinToRgb(kelvin: number): { r: number; g: number; b: number; hex: string } {
  const temp = Math.max(1000, Math.min(40000, kelvin)) / 100;
  let r: number, g: number, b: number;

  // Red
  if (temp <= 66) {
    r = 255;
  } else {
    r = temp - 60;
    r = 329.698727446 * Math.pow(r, -0.1332047592);
    r = Math.max(0, Math.min(255, r));
  }

  // Green
  if (temp <= 66) {
    g = temp;
    g = 99.4708025861 * Math.log(g) - 161.1195681661;
    g = Math.max(0, Math.min(255, g));
  } else {
    g = temp - 60;
    g = 288.1221695283 * Math.pow(g, -0.0755148492);
    g = Math.max(0, Math.min(255, g));
  }

  // Blue
  if (temp >= 66) {
    b = 255;
  } else if (temp <= 19) {
    b = 0;
  } else {
    b = temp - 10;
    b = 138.5177312231 * Math.log(b) - 305.0447927307;
    b = Math.max(0, Math.min(255, b));
  }

  const red = Math.round(r);
  const green = Math.round(g);
  const blue = Math.round(b);
  const hex = `#${((1 << 24) + (red << 16) + (green << 8) + blue).toString(16).slice(1)}`;

  return { r: red, g: green, b: blue, hex };
}

export const COLOR_TEMPERATURE_PRESETS = [
  { name: 'Warm White', kelvin: 2700, description: 'Cozy, intimate, living & bedrooms' },
  { name: 'Soft Warm', kelvin: 3000, description: 'Inviting, balanced warmth' },
  { name: 'Neutral White', kelvin: 4000, description: 'Clean, task-focused, kitchens' },
  { name: 'Cool White', kelvin: 5000, description: 'Vibrant, bright commercial' },
  { name: 'Daylight', kelvin: 6500, description: 'Crisp natural sun daylight' },
];
