"""Build the static data archive the mobile app reads.

    python -m solarhist.archive OUT_DIR [--offline] [--from 1995] [--to 2026] [--force]

Phones can't practically parse NOAA's 30 MB NetCDF files or crawl FTP, so this converts everything into small
files that any static host can serve (no server needed). Runs are incremental: finished years are left alone.

  index.json              what exists, and how recent it is
  flux/YYYY-MM.bin        1-minute flux:            uint16 LE arrays B[n], A[n]            (n = minutes in month)
  flux/YYYY.bin           30-minute buckets:        uint16 LE arrays Bmax[n], Bmin[n], Amax[n]
  flux/all.bin            12-hour buckets from 1995-01-01, same three arrays
  flares/YYYY.json        [begin, peak, end, class, integrated flux, region, satellite]   (times: epoch minutes)
  flares/major.json       the same rows for every flare >= M1, all years
  earth/YYYY.json         hourly v, n, bz, kp, dst, p10 (null = no data)
  cmes/YYYY.json          CMEs with linked flares, shock arrival and storm

Flux encoding: code = round((log10(W/m2) + 10) * 8000); 0 means no data.
"""
from __future__ import annotations

import argparse
import json
import time
from datetime import datetime, timedelta
from pathlib import Path

import numpy as np
import pandas as pd
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

from . import cmes, core, omni

FIRST_YEAR = 1995
YEAR_STEP, ALL_STEP = 30, 720


def encode(v: np.ndarray) -> np.ndarray:
    v = np.asarray(v, dtype="float64")
    out = np.zeros(len(v), dtype="<u2")
    ok = np.isfinite(v) & (v > 0)
    out[ok] = np.clip(np.round((np.log10(v[ok]) + 10) * 8000), 1, 65535)
    return out


def buckets(codes: np.ndarray, size: int, how) -> np.ndarray:
    """Max/min per bucket ignoring missing (0) samples."""
    pad = -len(codes) % size
    m = np.pad(codes, (0, pad)).reshape(-1, size).astype("int64")
    if how is np.min:
        m = np.where(m == 0, 1 << 20, m)
        r = m.min(axis=1)
        r[r == 1 << 20] = 0
        return r.astype("<u2")
    return m.max(axis=1).astype("<u2")


def month_frame(y: int, m: int, offline: bool) -> pd.DataFrame | None:
    a = datetime(y, m, 1)
    b = datetime(y + (m == 12), m % 12 + 1, 1)
    if not offline:
        df, _ = core.load_flux(a, b)
        return df if len(df) else None
    for _, _, cands in core._periods(a, b, None):
        for s in cands:
            p = core._unit_path(s, y, None if s in core.NEW_SATS else m)
            if p.exists():
                df = core._read_unit(p).loc[a:b - timedelta(minutes=1)]
                if df["b"].notna().any():
                    return df
    return None


def minutes(t) -> int | None:
    return None if t is None or pd.isna(t) else int(pd.Timestamp(t).timestamp() // 60)


def put(path: Path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    core.write_atomic(path, data if isinstance(data, bytes) else json.dumps(data, separators=(",", ":"), allow_nan=False))


def build_flux(out: Path, y: int, offline: bool):
    parts, any_data = [], False
    for m in range(1, 13):
        a, b = datetime(y, m, 1), datetime(y + (m == 12), m % 12 + 1, 1)
        n = int((b - a).total_seconds() // 60)
        df = month_frame(y, m, offline) if a < core._utcnow() else None
        B = A = np.zeros(n, dtype="<u2")
        if df is not None:
            df = df[~df.index.duplicated()].reindex(pd.date_range(a, periods=n, freq="min"))
            B, A = encode(df["b"].to_numpy()), encode(df["a"].to_numpy())
            put(out / f"flux/{y}-{m:02d}.bin", B.tobytes() + A.tobytes())
            any_data = True
        parts.append((B, A))
    if any_data:
        B, A = (np.concatenate(x) for x in zip(*parts))
        put(out / f"flux/{y}.bin", b"".join(buckets(*x).tobytes() for x in
                                            ((B, YEAR_STEP, np.max), (B, YEAR_STEP, np.min), (A, YEAR_STEP, np.max))))


def flare_rows(y: int, offline: bool) -> list:
    p = core.CACHE / "events" / f"flares_{y}.parquet"
    if offline and not p.exists():
        return []
    ev = pd.read_parquet(p) if offline else core.ensure_events_year(y)
    ev = core.dedupe_flares(ev)
    ev = ev[ev["peak_flux"] >= 1e-6]
    return [[minutes(r.begin), minutes(r.peak), minutes(r.end), r.cls, None if pd.isna(r.int_flux) else round(float(r.int_flux), 6),
             r.region if isinstance(r.region, str) else None, int(r.obs[1:])] for r in ev.itertuples()]


def build_earth(out: Path, y: int, offline: bool):
    a, b = datetime(y, 1, 1), datetime(y + 1, 1, 1)
    if offline:
        p = omni.OMNI_CACHE / f"omni2_h_{y}.parquet"
        h = pd.read_parquet(p) if p.exists() else None
    else:
        h = omni._hourly(a, b)
    if h is None or h.empty:
        return
    idx = pd.date_range(a, b, freq="h", inclusive="left")
    h = h.loc[a:b - timedelta(seconds=1)].copy()
    h.index = h.index.floor("h")
    h = h[~h.index.duplicated()].reindex(idx)
    if y >= 2020:                               # OMNI's GOES protons stop in early 2020; use GOES-16+ SGPS
        for m0, m1 in omni._months(a, min(b, core._utcnow())):
            p = omni.OMNI_CACHE / f"sgps_p10_{m0:%Y_%m}.parquet"
            s = (pd.read_parquet(p) if p.exists() else None) if offline else omni._protons(m0, m1, False)
            if s is not None and len(s):
                h["p10"] = h["p10"].fillna(s["p10"].resample("h").max().reindex(idx))
    digits = {"v": 0, "n": 1, "bz": 1, "kp": 1, "dst": 0, "p10": 2}
    put(out / f"earth/{y}.json", {c: [None if pd.isna(v) else (int(round(v)) if d == 0 else round(float(v), d)) for v in h[c]]
                                  for c, d in digits.items()})


def build_cmes(out: Path, y: int):
    rows = cmes.cmes(datetime(y, 1, 1), min(datetime(y + 1, 1, 1), core._utcnow()))
    keep = [r for r in rows if (r["speed"] or 0) >= 500 or r["arrival"] or r["storm"] or r["flares"] or r["type"] == "halo"]
    put(out / f"cmes/{y}.json", keep)


def build_all(out: Path, last: int) -> int | None:
    """12-hour overview of the whole record, from the yearly files. Returns the last minute with data."""
    cols, size = [[], [], []], ALL_STEP // YEAR_STEP
    last_data = None
    for y in range(FIRST_YEAR, last + 1):
        n = (datetime(y + 1, 1, 1) - datetime(y, 1, 1)).days * 1440 // YEAR_STEP
        p = out / f"flux/{y}.bin"
        arr = np.frombuffer(p.read_bytes(), dtype="<u2").reshape(3, n) if p.exists() else np.zeros((3, n), dtype="<u2")
        if arr[0].any():
            last_data = minutes(datetime(y, 1, 1)) + (int(np.nonzero(arr[0])[0][-1]) + 1) * YEAR_STEP
        for i, how in enumerate((np.max, np.min, np.max)):
            cols[i].append(buckets(arr[i], size, how))
    put(out / "flux/all.bin", b"".join(np.concatenate(c).tobytes() for c in cols))
    return last_data


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    now = core._utcnow()
    ap.add_argument("out", type=Path)
    ap.add_argument("--offline", action="store_true", help="only use files already in cache/")
    ap.add_argument("--from", dest="first", type=int, default=FIRST_YEAR)
    ap.add_argument("--to", dest="last", type=int, default=now.year)
    ap.add_argument("--force", action="store_true", help="rebuild finished years too")
    o = ap.parse_args()
    out, failed = o.out, []
    # A batch job can afford to wait out a slow or busy server; one lost request would otherwise drop a whole year.
    core.HTTP.mount("https://", HTTPAdapter(pool_maxsize=16, max_retries=Retry(
        total=4, backoff_factor=3, status_forcelist=(429, 500, 502, 503, 504), raise_on_status=False)))
    for y in range(o.first, o.last + 1):
        recent = y >= (now - timedelta(days=60)).year
        jobs = {"flux": (f"flux/{y}.bin", lambda: build_flux(out, y, o.offline)),
                "flares": (f"flares/{y}.json", lambda: (rows := flare_rows(y, o.offline)) and put(out / f"flares/{y}.json", rows)),
                "earth": (f"earth/{y}.json", lambda: build_earth(out, y, o.offline))}
        if not o.offline:
            jobs["cmes"] = (f"cmes/{y}.json", lambda: build_cmes(out, y))
        for name, (rel, job) in jobs.items():
            if (out / rel).exists() and not recent and not o.force:
                continue
            t = time.time()
            try:
                job()
                print(f"{y} {name} {time.time() - t:.1f}s", flush=True)
            except Exception as e:                      # one source being down shouldn't lose the rest
                failed.append(f"{y} {name}: {e}")
                print(f"{y} {name} FAILED {e}", flush=True)
    through = build_all(out, now.year)
    rows = [r for p in sorted((out / "flares").glob("[12]*.json")) for r in json.loads(p.read_text()) if r[3][0] in "MX"]
    put(out / "flares/major.json", rows)
    years = lambda d, ext: sorted(int(p.stem) for p in (out / d).glob(f"[12][0-9][0-9][0-9].{ext}"))
    put(out / "index.json", {"version": 1, "generated": minutes(now), "fluxThrough": through, "firstYear": FIRST_YEAR,
                             "months": sorted(p.stem for p in (out / "flux").glob("*-*.bin")), "fluxYears": years("flux", "bin"),
                             "flareYears": years("flares", "json"), "earthYears": years("earth", "json"), "cmeYears": years("cmes", "json")})
    if failed:
        print("Some parts failed; rerun to fill them in:")
        for f in failed:                                # "::warning::" makes GitHub list it on the run's page
            print("::warning::" + " ".join(f.split())[:300])


if __name__ == "__main__":
    main()
