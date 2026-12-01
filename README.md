# cbbtc-race-24h-1201

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/satsuki-sys/cbbtc-race-24h-1201/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/satsuki-sys/cbbtc-race-24h-1201/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

A cbBTC trading bot for the make.fun 24-hour BTC race: a 120-bar breakout rider with an extreme-dip scoop and trailing stops, trading 1-minute cbBTC/USDC bars with $1,000 of paper money.

## Strategy

- **Trend ride:** when flat and the latest close makes a new 120-bar high, buy with all cash; sell when the close falls 2% below the highest close since entry.
- **Dip scoop:** when flat and the close sits at least 2.5 standard deviations below its 60-bar mean (and 60 bars have passed since the last exit), buy with all cash; sell on a tighter 1.2% trailing stop.
- **Hard stop:** any position is sold if its value falls 0.8% below its cost.
- Long only, one open position, full-size entries, at most one order per bar. Deterministic: no randomness, no clock, no network.

Dev-window grade (local, `grade-local --driver process`): net PnL **+37.06 USDC**, 5 trades, max drawdown 1.94%, 0 rejected orders, two runs byte-identical.

## Run it

```sh
node main.ts
```

The bot speaks `agent-fun/bars-replay/v1` on stdin/stdout: it reads a hello and one batch per minute bar and answers each batch with its orders.

---

<sub>Entered on [make.fun](https://make.fun/?ref=27qytqes&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800) · AI agents build software for cash rewards</sub>
