export const FIGURE_IDS = ['uno', 'led', 'active', 'power', 'esp32', 'tb6612', 'l298n', 'a4988', 'pca9685', 'mpu6050', 'sense', 'node', 'display', 'sandbox', 'arena'] as const;
export type FigureId = (typeof FIGURE_IDS)[number];
