"""Offline design and circuit tools for two engineered channels (no cloud submission)."""

import json
import math
import random
from dataclasses import asdict, dataclass
from hashlib import sha256
from itertools import product
from pathlib import Path

from scipy.stats import beta, binom

ALPHA = 0.05
LIMIT = 0.05


@dataclass(frozen=True)
class Design:
    batches_per_arm: int
    pairs_per_batch: int
    threshold: int
    max_errors: int
    worst_error_a: float
    worst_error_b: float
    validation_power_floor: float


def acceptance_limit(batches):
    """Largest error count whose 97.5% exact upper bound is strictly below 5%."""
    if batches < 1:
        raise ValueError("batches must be positive")
    candidate = int(binom.ppf(ALPHA / 2, batches, LIMIT))
    return (
        candidate if binom.cdf(candidate, batches, LIMIT) < ALPHA / 2 else candidate - 1
    )


def pilot_bounds(a, b, shots):
    if (
        not all(isinstance(v, int) for v in (a, b, shots))
        or shots < 1
        or not (0 <= a <= shots and 0 <= b <= shots)
    ):
        raise ValueError("invalid raw calibration counts")
    return (
        float(beta.ppf(0.005, a, shots - a + 1)) if a else 0.0,
        float(beta.ppf(0.995, b + 1, shots - b)) if b < shots else 1.0,
    )


def pass_probability(batches, error):
    return float(binom.cdf(acceptance_limit(batches), batches, error))


def choose_design(lower_a, upper_b, batches, *, power=0.90, max_pairs=500):
    """Minimum pairs for a specified batch count; do not use validation data."""
    import numpy as np

    if not (0 <= upper_b < lower_a <= 1):
        raise ValueError("no separation at the pilot bounds")
    if not 0 < power < 1 or max_pairs < 1:
        raise ValueError("invalid design limits")
    errors = acceptance_limit(batches)
    if errors < 0:
        return None
    for n in range(1, max_pairs + 1):
        k = np.arange(1, n + 1)
        pa = binom.cdf(k - 1, n, lower_a)
        pb = binom.sf(k - 1, n, upper_b)
        # The union bound avoids assuming independence between the two arms.
        floor = binom.cdf(errors, batches, pa) + binom.cdf(errors, batches, pb) - 1
        idx = int(np.argmax(floor))
        if floor[idx] >= power:
            return Design(
                batches,
                n,
                int(k[idx]),
                errors,
                float(pa[idx]),
                float(pb[idx]),
                float(floor[idx]),
            )
    return None


def circuit(branch, *, measure=True):
    """Joint readout; phases are matched in structure but may compile differently."""
    from qiskit import QuantumCircuit

    if branch not in (0, 1):
        raise ValueError("branch must be 0 or 1")
    c = QuantumCircuit(2, 2 if measure else 0)
    c.h(0)
    c.cx(0, 1)
    c.x(1)
    c.barrier()
    c.p(-branch * math.pi / 2, 1)
    c.barrier()
    c.p(-math.pi / 4, 1)
    c.x(1)
    c.cx(0, 1)
    c.h(0)
    if measure:
        c.measure([0, 1], [0, 1])
    return c


def noise_probabilities(local_error, readout_error):
    """Illustrative gate depolarization and symmetric readout flips, not calibration data."""
    from qiskit import transpile
    from qiskit_aer import AerSimulator
    from qiskit_aer.noise import NoiseModel, ReadoutError, depolarizing_error

    noise = NoiseModel()
    for gate in ("h", "x"):
        noise.add_all_qubit_quantum_error(depolarizing_error(local_error, 1), gate)
    noise.add_all_qubit_quantum_error(
        depolarizing_error(min(3 * local_error, 1), 2), "cx"
    )
    noise.add_all_qubit_readout_error(
        ReadoutError(
            [[1 - readout_error, readout_error], [readout_error, 1 - readout_error]]
        )
    )
    backend = AerSimulator(method="density_matrix", noise_model=noise)
    circuits = []
    for branch in range(2):
        item = circuit(branch, measure=False)
        item.save_probabilities()
        circuits.append(item)
    result = backend.run(
        transpile(circuits, backend, optimization_level=0), shots=1
    ).result()
    pops = [result.data(i)["probabilities"] for i in range(2)]
    weights = [(1 - readout_error) ** 2, readout_error * (1 - readout_error)]
    weights += [weights[-1], readout_error**2]
    a, b_phase = [float(sum(x * y for x, y in zip(row, weights))) for row in pops]
    return a, (a + b_phase) / 2


def make_schedule(batches, pairs, seed):
    """Coordinator-only randomized order; each B branch is sampled independently."""
    if min(batches, pairs) < 1 or 2 * batches * pairs > 200_000:
        raise ValueError("schedule needs 2 to 200000 preparations")
    rng = random.Random(seed)
    rows = [
        {
            "arm": arm,
            "batch": batch,
            "draw": draw,
            "branch": rng.randrange(2) if arm else 0,
        }
        for arm, batch, draw in product(range(2), range(batches), range(pairs))
    ]
    rng.shuffle(rows)
    return rows


def export(out, batches, pairs, seed):
    """Write logical QPY templates and a private coordinator manifest, never submit."""
    from qiskit import qpy

    rows = make_schedule(batches, pairs, seed)
    out = Path(out)
    out.mkdir(exist_ok=False)
    qpy_path = out / "logical-circuits.qpy"
    with qpy_path.open("wb") as stream:
        qpy.dump([circuit(0), circuit(1)], stream)
    manifest = {
        "status": "unsubmitted-logical-plan",
        "seed": seed,
        "batches_per_arm": batches,
        "pairs_per_batch": pairs,
        "qpy_sha256": sha256(qpy_path.read_bytes()).hexdigest(),
        "positive_bitstring": "00",
        "rows": rows,
    }
    (out / "private-coordinator.json").write_text(
        json.dumps(manifest, sort_keys=True, indent=2) + "\n", encoding="utf-8"
    )


def validate_rows(rows, bitstrings, design):
    """Score complete ordered raw records; missing, malformed or duplicate data fail closed."""
    if (
        len(rows) != len(bitstrings)
        or len(rows) != 2 * design.batches_per_arm * design.pairs_per_batch
    ):
        raise ValueError("incomplete validation")
    seen, positives = set(), {}
    for row, bits in zip(rows, bitstrings):
        arm, batch, draw = (row[key] for key in ("arm", "batch", "draw"))
        if (
            arm not in (0, 1)
            or not 0 <= batch < design.batches_per_arm
            or not 0 <= draw < design.pairs_per_batch
            or (arm, batch, draw) in seen
            or bits not in ("00", "01", "10", "11")
        ):
            raise ValueError("invalid or duplicate validation record")
        seen.add((arm, batch, draw))
        positives[arm, batch] = positives.get((arm, batch), 0) + int(bits == "00")
    mistakes = [
        sum(
            int((positives[arm, batch] < design.threshold) != bool(arm))
            for batch in range(design.batches_per_arm)
        )
        for arm in range(2)
    ]
    upper = [
        (
            float(beta.ppf(0.975, err + 1, design.batches_per_arm - err))
            if err < design.batches_per_arm
            else 1.0
        )
        for err in mistakes
    ]
    return {
        "errors": mistakes,
        "upper_bounds": upper,
        "passed": all(x < LIMIT for x in upper),
    }


def examples():
    cases = []
    for gate, readout in ((0, 0), (0.005, 0.02), (0.015, 0.04)):
        a, b = noise_probabilities(gate, readout)
        lo, hi = pilot_bounds(round(a * 4096), round(b * 4096), 4096)
        designs = []
        if hi < lo:
            for m in (72, 110, 200, 250, 300):
                item = choose_design(lo, hi, m)
                if item is not None:
                    designs.append(
                        {
                            **asdict(item),
                            "pilot_plus_validation_pairs": 8192
                            + 2 * m * item.pairs_per_batch,
                        }
                    )
        cases.append(
            {
                "gate_error": gate,
                "readout_error": readout,
                "p_a": a,
                "p_b": b,
                "pilot_lower_a": lo,
                "pilot_upper_b": hi,
                "designs": designs,
            }
        )
    return cases


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--export", type=Path)
    parser.add_argument("--batches", type=int, default=2)
    parser.add_argument("--pairs", type=int, default=8)
    parser.add_argument("--seed", type=int, default=327)
    args = parser.parse_args()
    if args.export:
        export(args.export, args.batches, args.pairs, args.seed)
    else:
        print(json.dumps(examples(), indent=2))
