// Stage 1: nothing is stored, so every request is the model's first.
export const statelessMemory = () => ({
  getHistory: () => [],
  saveTurn() {},
  clear() {},
});
