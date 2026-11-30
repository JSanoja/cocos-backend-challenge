/** One open position (quantity > 0). Amounts and percentages: strings with 2 decimals. */
export interface PositionDto {
  instrumentId: number;
  ticker: string;
  name: string;
  quantity: number;
  /** null when the instrument has no market data (A-25). */
  lastPrice: string | null;
  /** quantity · lastPrice; null without market data, and then excluded from the total (A-25). */
  marketValue: string | null;
  /** Weighted average cost of the open position (BR-04). */
  averageCost: string;
  /** (lastPrice − averageCost) / averageCost · 100 (BR-05). */
  totalReturnPct: string | null;
  /** (close − previousClose) / previousClose · 100 (BR-05). */
  dailyReturnPct: string | null;
}

/** RFC §6.1. */
export interface PortfolioResponse {
  accountNumber: string | null;
  /** Net cash + Σ marketValue of the listed positions (BR-06). */
  totalAccountValue: string;
  /** Net cash − reservedCash: what a new BUY or CASH_OUT may use (BR-02). */
  availableCash: string;
  /** Σ size · price of the LIMIT BUY orders still NEW (BR-02). */
  reservedCash: string;
  /** Sorted by ticker (A-26). */
  positions: PositionDto[];
}
