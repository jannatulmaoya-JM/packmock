// Everything is stored in millimetres; units only change what people see and type.

export type Unit = "mm" | "cm" | "in";

export const UNITS: Record<Unit, { label: string; perUnit: number; decimals: number; step: number }> = {
  mm: { label: "mm", perUnit: 1, decimals: 0, step: 1 },
  cm: { label: "cm", perUnit: 10, decimals: 1, step: 0.1 },
  in: { label: "in", perUnit: 25.4, decimals: 2, step: 0.05 },
};

export const UNIT_OPTIONS = (Object.keys(UNITS) as Unit[]).map((id) => ({ id, label: UNITS[id].label }));

/** Millimetres → number in the chosen unit, rounded for display. */
export const toUnit = (mm: number, u: Unit) => {
  const { perUnit, decimals } = UNITS[u];
  const p = 10 ** decimals;
  return Math.round((mm / perUnit) * p) / p;
};

/** Number typed in the chosen unit → millimetres. */
export const fromUnit = (value: number, u: Unit) => value * UNITS[u].perUnit;

/** "70 mm", "7 cm", "2.76 in" */
export const formatLen = (mm: number, u: Unit) => `${toUnit(mm, u)} ${UNITS[u].label}`;
