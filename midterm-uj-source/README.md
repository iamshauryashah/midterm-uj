# May the Best Win

A static 2028 US Senate election lab. Run Democratic and Republican primaries for the 34 regular Class III seats, then simulate the general election using those nominees. Rerunning the general keeps the same nominees. Start over to draw new primary results.

Candidates and vote shares are fictional. The model uses illustrative state baselines and simulated national, state, and candidate effects. It omits special elections and state specific election rules. The map geometry is from [US Atlas](https://github.com/topojson/us-atlas).

## Run locally

From this directory, run `python3 -m http.server 8000` and open http://localhost:8000.

## Deploy

Serve this directory (`midterm-uj-source`) as static files. No build step or environment variables are required. The old `/simulator/` URL forwards to the lab.
