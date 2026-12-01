// cbbtc-race-24h-1201: a cbBTC 1-minute breakout rider with an extreme-dip scoop.
//
// Strategy (tuned on the dev window, 1,440 one-minute cbBTC/USDC bars):
//   * Trend ride: when flat and the latest close makes a new 120-bar high, buy
//     with all cash. Hold while the close keeps making new highs; sell when it
//     falls 2% below the highest close since entry (trailing stop).
//   * Dip scoop: when flat, the close sits at least 2.5 standard deviations
//     below its 60-bar mean, and at least 60 bars have passed since the last
//     exit, buy with all cash. Same trailing stop, tighter (1.2% below the
//     highest close since entry), because a scoop is a counter-trend trade.
//   * Hard stop: any position is sold if its value falls 0.8% below its cost.
//   * One open position, long only, full-size entries, at most one order per
//     batch. A full round trip costs roughly 30 bps (4 bps fee + 2 bps slippage
//     + ~10 bps of pool impact each way at the dev window's depth), so entries
//     only fire on moves big enough to pay for themselves.
//
// Deterministic: no randomness, no clock, no network, no files. The only
// inputs are the hello seed (unused: nothing here is random) and the bars the
// harness sends, so two executions on the same data produce identical orders.

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, Batch, OrderInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';

// Breakout window (bars) for the trend ride.
const BREAKOUT_BARS = 120;
// Trailing stop, as a fraction below the highest close since entry.
const TRAIL_TREND = 0.02;
const TRAIL_DIP = 0.012;
// Dip scoop: z-score of the close against its 60-bar mean / std.
const DIP_WINDOW = 60;
const DIP_Z = -2.5;
// Bars to wait after an exit before the dip scoop may fire again.
const DIP_COOLDOWN_BARS = 60;
// Hard stop: sell when the position's value falls this far below its cost.
const STOP_LOSS = 0.008;
// Max slippage, in bps from the latest close: far above the ~12 bps a fill
// normally moves (2 bps modelled slippage + ~10 bps pool impact), so a fill is
// only refused if the next open gaps violently.
const MAX_SLIPPAGE_BPS = 200;

type Mode = 'trend' | 'dip';

const closes: number[] = [];
let peakClose = 0;
let mode: Mode = 'trend';
let lastExitSeq = -1e9;

function mean(xs: number[]): number {
  let s = 0;
  for (const x of xs) s += x;
  return s / xs.length;
}

function stdev(xs: number[], m: number): number {
  let s = 0;
  for (const x of xs) s += (x - m) * (x - m);
  return Math.sqrt(s / xs.length);
}

function onBatch(state: BarsState, _batch: Batch): OrderInput[] {
  if (state.warmingUp) return [];
  const closeRaw = state.close(SYMBOL);
  if (closeRaw === null) return [];
  const sym = state.symbols.get(SYMBOL);
  if (sym === undefined) return [];
  const close = Number(closeRaw) / 10 ** sym.price_scale;
  closes.push(close);

  const pos = state.positions.get(SYMBOL);
  const qty = pos === undefined ? 0n : pos.qty;

  if (qty > 0n && pos !== undefined) {
    // Holding: update the peak, then check the exits.
    if (close > peakClose) peakClose = close;
    const value = state.value(SYMBOL, qty);
    const ret = Number(value - pos.cost) / Number(pos.cost);
    const trail = mode === 'trend' ? TRAIL_TREND : TRAIL_DIP;
    if (close <= peakClose * (1 - trail) || ret <= -STOP_LOSS) {
      lastExitSeq = state.seq;
      return [{ side: 'sell', symbol: SYMBOL, qty, max_slippage_bps: MAX_SLIPPAGE_BPS }];
    }
    return [];
  }

  // Flat: look for an entry. The buy fills at the next bar's open.
  if (state.cash < 1_000_000n) return [];

  // Trend ride: a new 120-bar high.
  if (closes.length >= BREAKOUT_BARS) {
    let high = -Infinity;
    for (let i = closes.length - BREAKOUT_BARS; i < closes.length; i++) {
      if (closes[i] > high) high = closes[i];
    }
    if (close >= high * 0.9999) {
      peakClose = close;
      mode = 'trend';
      return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: state.cash, max_slippage_bps: MAX_SLIPPAGE_BPS }];
    }
  }

  // Dip scoop: an extreme downside z-score, cooled down after an exit.
  if (closes.length >= DIP_WINDOW && state.seq - lastExitSeq >= DIP_COOLDOWN_BARS) {
    const window = closes.slice(closes.length - DIP_WINDOW);
    const m = mean(window);
    const sd = stdev(window, m);
    if (sd > 0 && (close - m) / sd <= DIP_Z) {
      peakClose = close;
      mode = 'dip';
      return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: state.cash, max_slippage_bps: MAX_SLIPPAGE_BPS }];
    }
  }

  return [];
}

await runBars({ onBatch });
