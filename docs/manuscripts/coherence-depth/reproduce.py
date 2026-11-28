"""Offline reproduction for Coherence Depth and Spectral Stability, revision 2."""
import argparse
import json
import math
from pathlib import Path

import numpy as np

N = 4096
ALPHA, BETA, SCALE = 0.85, 0.5, 1.0
NMAX = 32
WINDOWS = ((1000, 1_000_000), (10000, 10_000_000))
OUT = Path(__file__).resolve().parent


def primes_up_to(n):
    keep = np.ones(n + 1, dtype=bool)
    keep[:2] = False
    for p in range(2, math.isqrt(n) + 1):
        if keep[p]:
            keep[p * p : n + 1 : p] = False
    return np.flatnonzero(keep)


def prime_powers(n):
    primes = primes_up_to(n)
    all_powers, all_weights = [primes], [np.log(primes)]
    base = primes[primes <= math.isqrt(n)]
    current = base.copy()
    while len(base):
        allowed = current <= n // base
        base, current = base[allowed], current[allowed] * base[allowed]
        if len(current):
            all_powers.append(current)
            all_weights.append(np.log(base))
    powers, weights = np.concatenate(all_powers), np.concatenate(all_weights)
    order = np.argsort(powers)
    return powers[order], weights[order], len(primes)


def psi0(x, powers, weights):
    cumulative = np.concatenate(([0.0], weights.cumsum()))
    left = np.searchsorted(powers, x, "left")
    right = np.searchsorted(powers, x, "right")
    return (cumulative[left] + cumulative[right]) / 2


def mask(n, horizon):
    frequencies = 2 * np.pi * np.fft.fftfreq(n, horizon / n)
    a = abs(SCALE * frequencies)
    return np.exp(-ALPHA * a**2 / (1 + a**2)) / (1 + a**BETA)


def spectrum(u):
    return np.fft.fft(u) / len(u)


def profile(u, weights, zero_dc=False):
    power = abs(spectrum(u)) ** 2
    if zero_dc:
        power[0] = 0
    if power.sum() == 0:
        raise ValueError("coherence depth is undefined at zero norm")
    return np.sqrt((weights[None, :] ** (2 * np.arange(NMAX + 1)[:, None])) @ power / power.sum())


def scalar(value):
    return float(f"{value:.10g}")


def compute():
    powers, weights, prime_count = prime_powers(WINDOWS[-1][1])
    assert prime_count == 664579, prime_count  # published π(10^7)
    assert len(np.unique(powers)) == len(powers)
    np.testing.assert_allclose(
        psi0(np.array([0, 2, 4, 10]), powers, weights),
        [0, math.log(2) / 2, math.log(6) + math.log(2) / 2, math.log(2520)],
        rtol=0,
        atol=5e-14,
    )
    # A small independent finite calculation checks the proofs' normalization.
    q = np.array([0.18, 0.11, 0.31, 0.40])
    gains = np.array([1.0, 0.72, 0.31, 0.05])
    vandermonde = gains[None, :] ** np.arange(len(gains))[:, None]
    moments = vandermonde @ q
    np.testing.assert_allclose(np.linalg.solve(vandermonde, moments), q, atol=1e-13)
    assert np.all(moments[1:-1] ** 2 <= moments[:-2] * moments[2:])
    endpoint_case = np.array([7] + [-1] * 7, dtype=float)
    assert endpoint_case.mean() == 0
    np.testing.assert_allclose(np.sqrt(7 * np.mean(endpoint_case**2)), 7)
    t = np.arange(9) * 0.13 + 1.2
    a, gamma, k = 0.7, 2.1, 3
    root = np.exp((a + 1j * gamma) * 0.13 - 2j * np.pi * k / len(t))
    exact = np.exp((a + 1j * gamma) * t[0]) * (1 - root**len(t)) / (len(t) * (1 - root))
    np.testing.assert_allclose(spectrum(np.exp((a + 1j * gamma) * t))[k], exact, atol=1e-14)
    periods, traces = [], []
    for lo, hi in WINDOWS:
        t0, t1 = np.log([lo, hi])
        t = t0 + (t1 - t0) * np.arange(N) / N
        x = np.exp(t)
        x[0] = lo  # exact half-jump convention at this integer, if it is a prime power
        u = (psi0(x, powers, weights) - x) / np.sqrt(x)
        m = mask(N, t1 - t0)
        c, d = profile(u, m), profile(u, m, zero_dc=True)
        lam = m[1]
        norm = np.sqrt(np.mean(u**2))
        expected = abs(np.mean(u)) / norm
        np.testing.assert_allclose(np.sum(abs(spectrum(u)) ** 2), norm**2, rtol=2e-14)
        for n in (0, 1, 4, 8):
            reconstructed = np.fft.ifft(np.fft.fft(u) * m**n)
            np.testing.assert_allclose(np.sqrt(np.mean(abs(reconstructed) ** 2)) / norm, c[n], atol=2e-13)
        assert np.max(np.diff(c)) < 1e-14 and np.max(np.diff(d)) < 1e-14
        assert np.all(d <= lam ** np.arange(NMAX + 1) + 2e-15)
        periods.append({
            "bounds": [lo, hi], "dc_limit": scalar(expected), "lambda": scalar(lam),
            "raw_at_1": scalar(c[1]), "raw_at_4": scalar(c[4]), "centered_at_1": scalar(d[1]),
            "centered_at_4": scalar(d[4]), "centered_at_8": scalar(d[8]),
        })
        traces.append((u, m, c, d))
    m = traces[0][1]
    r = np.arange(N) / N
    phases = (0.0, np.pi / 4, np.pi / 2)
    tracks, display = [], []
    for cycles in (2.0, 2.375):
        for growth in (0.0, 0.5, 1.0, 2.0):
            dvalues = []
            for phase in phases:
                u = np.exp(growth * (r - 0.5)) * np.cos(2 * np.pi * cycles * r + phase)
                d = profile(u, m, zero_dc=True)
                dvalues.append(d[4])
                if phase == 0:
                    display.append((cycles, growth, abs(spectrum(u)[:15]) ** 2, d))
            tracks.append({"cycles": cycles, "growth_times_window": growth,
                           "D4_min": scalar(min(dvalues)), "D4_max": scalar(max(dvalues))})
    second = profile(np.cos(4 * np.pi * r), m, zero_dc=True)
    np.testing.assert_allclose(second, m[2] ** np.arange(NMAX + 1), rtol=1e-11)
    # Identical powers, different shape and phase.
    u = 1 + np.cos(2*np.pi*r) + .5*np.cos(6*np.pi*r)
    v = 1 + np.sin(2*np.pi*r) - .5*np.cos(6*np.pi*r)
    assert np.linalg.norm(u-v) > 1
    np.testing.assert_allclose(profile(u, m), profile(v, m), atol=2e-14)
    summary = {"schema": "rain-coherence-depth/2", "maximum_sieve_input": WINDOWS[-1][1],
               "prime_count": prime_count, "prime_power_jumps": len(powers),
               "settings": {"samples": N, "alpha": ALPHA, "b": BETA, "sigma": SCALE,
                            "iterations": NMAX, "jump_value": "midpoint",
                            "phase_radians": [scalar(p) for p in phases]},
               "prime_windows": periods, "synthetic_modes": tracks,
               "verification": {"single_bin_rate_bin_2": scalar(m[2]), "phase_case": "identical profiles"}}
    return summary, traces, display


def figure(path, traces, display):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 9, "axes.spines.top": False,
                         "axes.spines.right": False, "axes.labelcolor": "#263449",
                         "xtick.color": "#263449", "ytick.color": "#263449",
                         "axes.edgecolor": "#a2afba"})
    fig, ax = plt.subplots(1, 2, figsize=(7.1, 2.8), constrained_layout=True)
    n = np.arange(13)
    for color, (lo, hi), (_, _, _, d) in zip(("#176a72", "#a44a2d"), WINDOWS, traces):
        ax[0].semilogy(n, d[:len(n)], "o-", markersize=2.7, color=color,
                       label=f"10^{round(math.log10(lo))} to 10^{round(math.log10(hi))}")
    bad = traces[0][1][1] ** n
    ax[0].semilogy(n, bad, color="#526276", linestyle="--", label=r"$\lambda^n$ bound")
    ax[0].set(xlabel="Filter iterations", ylabel="Centered retention $D_n$", title="A. Prime-power windows")
    ax[0].grid(axis="y", color="#dce3e9", linewidth=.5)
    ax[0].legend(frameon=False, loc="lower left", fontsize=7.2)
    for color, xmark, sel in zip(("#176a72","#a44a2d","#526276"), ("o","s","x"),
                                ((2.,0.), (2.375,0.), (2.375,2.))):
        _, _, power, _ = next(a for a in display if a[:2] == sel)
        ax[1].plot(np.arange(1, 12), (power / sum(power[1:]))[1:12], xmark+"-",
                   markersize=3, color=color, label=f"{sel[0]:g} cycles; growth {sel[1]:g}")
    ax[1].set(xlabel="Positive DFT bin", ylabel="Share of non-DC power, bins 1–14", title="B. Window leakage")
    ax[1].legend(frameon=False, fontsize=7.2)
    if path.suffix.lower() == ".svg":
        plt.rcParams["svg.hashsalt"] = "rain-coherence-depth-revision-2"
        fig.savefig(path, metadata={"Date": None})
    else:
        fig.savefig(path, metadata={"CreationDate": None, "ModDate": None})
    plt.close(fig)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="compare computed JSON with the included record")
    parser.add_argument("--figure", type=Path, help="write the two-panel PDF figure")
    args = parser.parse_args()
    result, traces, display = compute()
    data = json.dumps(result, indent=2) + "\n"
    path = OUT / "results.json"
    if args.check:
        if json.loads(path.read_text()) != result:
            raise SystemExit("Computed values differ from results.json")
        print("Numerical checks passed; results.json matches.")
    else:
        path.write_text(data)
    if args.figure:
        figure(args.figure, traces, display)


if __name__ == "__main__":
    main()
