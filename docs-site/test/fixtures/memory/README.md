# Reproducing the RAM benchmarks

Use Linux ARM64 Docker and Go 1.22 or newer for the imports. To verify the recorded readings without starting Typesense, run `node --test test/ram-estimate.test.mjs` from `docs-site` with Node 22.18 or newer.

- **Compact and vector search**. Extract `benchmark.zip` in a temporary directory. Follow `ram-bench/README.md` for the generator, server settings and checkpoints. The measurements in `measurements.csv` use decimal bytes. The archive also reports binary units.
- **Ecommerce**. Follow [the storefront instructions](storefront/README.md). The 12M import duration sums the first four nonempty `batch_seconds` readings (244 seconds). The 322 seconds elapsed also include checks and waits between stages.
- **Location spread**. With Python 3.9 or newer, run `output=$(mktemp -d)` and then `python3 location/run.py "$output/spread"` from this directory. Read the results in `$output/spread/<profile>/run.log`. Pass `--prepare-only` to write just the four generators and shell scripts. The full run starts two isolated servers at a time. Each imports 10K, 100K and 1M listings cumulatively.

## Location controls

The four JSONL files in `location/` contain the schema and the original process readings at each checkpoint. All four runs used the compact catalog with eight fields sent. Only the coordinate generator and whether we indexed the location changed.

| File | Latitude | Longitude | Indexed location |
| --- | --- | --- | --- |
| text | 25° to 49° | −124° to −67° | No |
| local | 42° to 43° | −74° to −73° | Yes |
| catalog | 25° to 49° | −124° to −67° | Yes |
| wide | −60° to 60° | −180° to 180° | Yes |

For each row of `location-spread.csv`, use the median of five `VmRSS` readings and the largest `VmHWM`. To estimate the cost of a location index, subtract the text control at the same document count. At 1M, the control used 205 MB in these runs and 188 MB in the original run. Local and Worldwide use the 205 MB control. Regional uses the original paired runs from 1M through 20M and these smaller runs below 1M. Between checkpoints the calculator linearly interpolates the differences.
