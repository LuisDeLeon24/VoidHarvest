/**
 * Pure economic functions for crop-rotation profitability, discounted viability
 * and risk-adjusted margins. All monetary values are in real Guatemalan quetzales
 * (GTQ) unless noted; use `deflateToBaseYear` from `@/lib/domain/units` first.
 */

export interface CostItem {
  /** Quantity of the input (units of `unit`). */
  quantity: number;
  /** Unit price of the input (GTQ per unit). */
  unitPrice: number;
}

/** Gross income for a crop: yield × price × area. */
export function grossIncome(
  yieldTPerHa: number,
  pricePerTonne: number,
  areaHa: number,
): number {
  return yieldTPerHa * pricePerTonne * areaHa;
}

/** Total cost for a crop: variable inputs plus allocated fixed costs. */
export function productionCost(items: CostItem[], fixedCost = 0): number {
  return (
    items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0) +
    fixedCost
  );
}

/** Gross margin: income − cost. */
export function grossMargin(income: number, cost: number): number {
  return income - cost;
}

/** Benefit/cost ratio: income ÷ cost. */
export function benefitCostRatio(income: number, cost: number): number {
  if (cost === 0) {
    throw new Error("Benefit/cost ratio is undefined when cost is 0.");
  }
  return income / cost;
}

/** Net present value of a cash-flow series, discounted at `rate` per period. */
export function npv(cashFlows: number[], rate: number): number {
  return cashFlows.reduce(
    (sum, cashFlow, period) => sum + cashFlow / Math.pow(1 + rate, period),
    0,
  );
}

function npvDerivative(cashFlows: number[], rate: number): number {
  return cashFlows.reduce((sum, cashFlow, period) => {
    if (period === 0) return sum;
    return sum - (period * cashFlow) / Math.pow(1 + rate, period + 1);
  }, 0);
}

/**
 * Internal rate of return (the rate where NPV = 0).
 *
 * Uses Newton-Raphson with a bisection fallback. Returns `null` when the series
 * has no sign change or when no root converges (e.g. multiple sign changes can
 * yield non-unique IRRs — prefer NPV/EAA in that case).
 */
export function irr(cashFlows: number[]): number | null {
  if (cashFlows.length < 2) return null;
  const hasPositive = cashFlows.some((value) => value > 0);
  const hasNegative = cashFlows.some((value) => value < 0);
  if (!hasPositive || !hasNegative) return null;

  let rate = 0.1;
  for (let iteration = 0; iteration < 100; iteration += 1) {
    const value = npv(cashFlows, rate);
    const slope = npvDerivative(cashFlows, rate);
    if (!Number.isFinite(slope) || Math.abs(slope) < 1e-12) break;
    const next = rate - value / slope;
    if (!Number.isFinite(next)) break;
    if (Math.abs(next - rate) < 1e-9) {
      rate = next;
      break;
    }
    rate = next <= -1 ? -0.9999 : next;
  }
  if (Number.isFinite(rate) && Math.abs(npv(cashFlows, rate)) < 1e-6) {
    return rate;
  }

  let low = -0.9999;
  let high = 1;
  let lowValue = npv(cashFlows, low);
  let highValue = npv(cashFlows, high);
  while (lowValue * highValue > 0 && high < 1e6) {
    high *= 2;
    highValue = npv(cashFlows, high);
  }
  if (lowValue * highValue > 0) return null;

  for (let iteration = 0; iteration < 200; iteration += 1) {
    const mid = (low + high) / 2;
    const midValue = npv(cashFlows, mid);
    if (Math.abs(midValue) < 1e-9) return mid;
    if (lowValue * midValue < 0) {
      high = mid;
      highValue = midValue;
    } else {
      low = mid;
      lowValue = midValue;
    }
  }
  return (low + high) / 2;
}

/** Equivalent annual annuity: annualizes an NPV over `periods` at `rate`. */
export function equivalentAnnualAnnuity(
  netPresentValue: number,
  rate: number,
  periods: number,
): number {
  if (periods <= 0) {
    throw new Error("Equivalent annual annuity requires periods > 0.");
  }
  if (rate === 0) return netPresentValue / periods;
  return (
    (netPresentValue * rate) / (1 - Math.pow(1 + rate, -periods))
  );
}

/** Risk-adjusted margin: expected margin minus `lambda` × standard deviation. */
export function riskAdjustedMargin(
  expectedMargin: number,
  lambda: number,
  standardDeviation: number,
): number {
  return expectedMargin - lambda * standardDeviation;
}
