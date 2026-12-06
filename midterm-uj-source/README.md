# May the Best Win

A static 2028 US presidential election lab. Run national party primaries with a sample of candidates with 2028 FEC filings, then simulate the Electoral College with the two nominees. Rerunning the general keeps the same nominees.

The site uses simulated vote shares, state baselines, and simplified primary weighting. It supports split electoral votes in Maine and Nebraska. Candidate source links appear in the interface. Map geometry is from [US Atlas](https://github.com/topojson/us-atlas).

## Run locally

From this directory, run `python3 -m http.server 8000` and open http://localhost:8000.

## Deploy

Serve this directory (`midterm-uj-source`) as static files. No build step or environment variables are required. The old `/simulator/` URL forwards to the lab.
