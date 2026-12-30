"""Recreate the geographic spread experiment in a new directory."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess
from zipfile import ZipFile

# The generator divides each offset by 100,000 to get degrees.
REGIONAL = ("25+float64(mix(x)%2400000)", "-124+float64(mix(x+1)%5700000)")
BOUNDS = {
    "catalog": REGIONAL,
    "local": ("42+float64(mix(x)%100000)", "-74+float64(mix(x+1)%100000)"),
    "wide": ("-60+float64(mix(x)%12000000)", "-180+float64(mix(x+1)%36000000)"),
    "text": REGIONAL,
}


def prepare(output):
    output.mkdir()
    with ZipFile(Path(__file__).resolve().parents[1] / "benchmark.zip") as archive:
        for key, coordinates in BOUNDS.items():
            directory = output / key
            directory.mkdir()
            for name in ("server.sh", "client.sh", "run.sh", "bench.go"):
                source = archive.read("ram-bench/" + name).decode()
                if name in ("server.sh", "client.sh"):
                    source = source.replace("tsram-", f"tscheck-{key}-")
                if name == "bench.go":
                    for old, new in zip(REGIONAL, coordinates):
                        if source.count(old) != 1:
                            raise ValueError(f"Expected one coordinate expression for {old}")
                        source = source.replace(old, new)
                (directory / name).write_text(source)


def run(directory):
    profile = "text" if directory.name == "text" else "geo"
    with (directory / "run.log").open("w") as log:
        subprocess.run(
            ["bash", "run.sh", profile, "10000", "100000", "1000000"],
            cwd=directory, check=True, stdout=log,
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--prepare-only", action="store_true", help="Skip Docker imports")
    args = parser.parse_args()
    prepare(args.output)
    if not args.prepare_only:
        with ThreadPoolExecutor(max_workers=2) as pool:
            list(pool.map(run, (args.output / key for key in BOUNDS)))
