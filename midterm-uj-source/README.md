# May the Best Win

A static 2028 US presidential election lab. Run national party primaries with four leading Democrats and four leading Republicans from the December 6, 2026 [Polymarket presidential winner snapshot](https://polymarket.com/event/presidential-election-winner-2028), then simulate the Electoral College with the two nominees. Review or edit the simulated head-to-head polls after the primary. On election night, votes report in waves, and the map and electoral tally update as races are called. Rerunning keeps the same nominees and uses the current poll inputs.

The site uses simulated vote shares, state baselines, and simplified primary weighting. It supports split electoral votes in Maine and Nebraska. The market selects the roster and does not weight the simulated votes. Map geometry is from [US Atlas](https://github.com/topojson/us-atlas).

## Run locally

From this directory, run `python3 -m http.server 8000` and open http://localhost:8000.

## Deploy

Serve this directory (`midterm-uj-source`) as static files. No build step or environment variables are required. The old `/simulator/` URL forwards to the lab.
