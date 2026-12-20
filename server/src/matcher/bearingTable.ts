export interface BearingDimensions {
  series: '60xx' | '62xx' | '63xx';
  boreMm: number;
  odMm: number;
  widthMm: number;
}

/**
 * ISO deep-groove ball bearing dimensions (bore x OD x width in mm)
 * covering 6000-6010, 6200-6210, and 6300-6310 series.
 */
export const BEARING_DIMENSIONS: Record<string, BearingDimensions> = {
  // 60xx extra-light series
  '6000': { series: '60xx', boreMm: 10, odMm: 26, widthMm: 8 },
  '6001': { series: '60xx', boreMm: 12, odMm: 28, widthMm: 8 },
  '6002': { series: '60xx', boreMm: 15, odMm: 32, widthMm: 9 },
  '6003': { series: '60xx', boreMm: 17, odMm: 35, widthMm: 10 },
  '6004': { series: '60xx', boreMm: 20, odMm: 42, widthMm: 12 },
  '6005': { series: '60xx', boreMm: 25, odMm: 47, widthMm: 12 },
  '6006': { series: '60xx', boreMm: 30, odMm: 55, widthMm: 13 },
  '6007': { series: '60xx', boreMm: 35, odMm: 62, widthMm: 14 },
  '6008': { series: '60xx', boreMm: 40, odMm: 68, widthMm: 15 },
  '6009': { series: '60xx', boreMm: 45, odMm: 75, widthMm: 16 },
  '6010': { series: '60xx', boreMm: 50, odMm: 80, widthMm: 16 },

  // 62xx light series
  '6200': { series: '62xx', boreMm: 10, odMm: 30, widthMm: 9 },
  '6201': { series: '62xx', boreMm: 12, odMm: 32, widthMm: 10 },
  '6202': { series: '62xx', boreMm: 15, odMm: 35, widthMm: 11 },
  '6203': { series: '62xx', boreMm: 17, odMm: 40, widthMm: 12 },
  '6204': { series: '62xx', boreMm: 20, odMm: 47, widthMm: 14 },
  '6205': { series: '62xx', boreMm: 25, odMm: 52, widthMm: 15 },
  '6206': { series: '62xx', boreMm: 30, odMm: 62, widthMm: 16 },
  '6207': { series: '62xx', boreMm: 35, odMm: 72, widthMm: 17 },
  '6208': { series: '62xx', boreMm: 40, odMm: 80, widthMm: 18 },
  '6209': { series: '62xx', boreMm: 45, odMm: 85, widthMm: 19 },
  '6210': { series: '62xx', boreMm: 50, odMm: 90, widthMm: 20 },

  // 63xx medium series
  '6300': { series: '63xx', boreMm: 10, odMm: 35, widthMm: 11 },
  '6301': { series: '63xx', boreMm: 12, odMm: 37, widthMm: 12 },
  '6302': { series: '63xx', boreMm: 15, odMm: 42, widthMm: 13 },
  '6303': { series: '63xx', boreMm: 17, odMm: 47, widthMm: 14 },
  '6304': { series: '63xx', boreMm: 20, odMm: 52, widthMm: 15 },
  '6305': { series: '63xx', boreMm: 25, odMm: 62, widthMm: 17 },
  '6306': { series: '63xx', boreMm: 30, odMm: 72, widthMm: 19 },
  '6307': { series: '63xx', boreMm: 35, odMm: 80, widthMm: 21 },
  '6308': { series: '63xx', boreMm: 40, odMm: 90, widthMm: 23 },
  '6309': { series: '63xx', boreMm: 45, odMm: 100, widthMm: 25 },
  '6310': { series: '63xx', boreMm: 50, odMm: 110, widthMm: 27 },
};
