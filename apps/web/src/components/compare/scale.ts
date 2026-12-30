/** Axes with round steps. Positions run from 0 to 1. */
export interface Scale {
  at: (value: number) => number;
  ticks: number[];
}

/** 1, 2 or 5 times a power of ten. */
const roundStep = (rough: number) => {
  const power = 10 ** Math.floor(Math.log10(rough));
  const part = rough / power;
  return (part <= 1 ? 1 : part <= 2 ? 2 : part <= 5 ? 5 : 10) * power;
};

export function linear(max: number, wanted = 4): Scale {
  const step = roundStep(Math.max(max, 1e-9) / wanted);
  const top = Math.ceil(max / step - 1e-9) * step;
  return {
    at: (value) => Math.min(1, Math.max(0, value / top)),
    ticks: Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step),
  };
}

/** Every step is the same number of times as much. Values below `floor` sit on the first line. */
export function logarithmic(values: number[], floor: number): Scale {
  const usable = values.map((value) => Math.max(value, floor));
  const low = Math.floor(Math.log10(Math.min(...usable)) + 1e-9);
  const high = Math.max(low + 1, Math.ceil(Math.log10(Math.max(...usable)) - 1e-9));
  return {
    at: (value) => (Math.log10(Math.max(value, 10 ** low)) - low) / (high - low),
    ticks: Array.from({ length: high - low + 1 }, (_, i) => 10 ** (low + i)),
  };
}

/** Moves labels apart that would cover each other. Input and output in pixels from the top. */
export function spread(tops: number[], gap: number, height: number): number[] {
  const order = tops.map((top, i) => ({ top, i })).sort((a, b) => a.top - b.top);
  for (let i = 1; i < order.length; i++) order[i].top = Math.max(order[i].top, order[i - 1].top + gap);
  let limit = height;
  for (let i = order.length - 1; i >= 0; i--) {
    order[i].top = Math.min(order[i].top, limit);
    limit = order[i].top - gap;
  }
  const out = new Array<number>(tops.length);
  for (const { top, i } of order) out[i] = top;
  return out;
}
