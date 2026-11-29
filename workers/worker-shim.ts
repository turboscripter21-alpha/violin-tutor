// TensorFlow.js 3.x calls `window` in a few browser helpers (e.g. setTimeoutCustom),
// which throws inside a Web Worker. Point `window` at the worker scope before tfjs loads.
const g = self as unknown as { window?: unknown };
if (typeof g.window === "undefined") g.window = self;
export {};
