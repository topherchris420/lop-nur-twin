import json
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase

from qiskit import qpy, transpile
from qiskit.quantum_info import Statevector
from qiskit_aer import AerSimulator

from finite_clock import (
    acceptance_limit,
    choose_design,
    circuit,
    export,
    make_schedule,
    noise_probabilities,
    pass_probability,
    pilot_bounds,
    validate_rows,
)


class FiniteClockTests(TestCase):
    def test_original_gate(self):
        self.assertEqual(acceptance_limit(200), 3)
        self.assertAlmostEqual(pass_probability(200, 0.04), 0.039529, places=5)
        self.assertEqual(acceptance_limit(300), 7)

    def test_exact_ideal_and_noisy(self):
        a, b = noise_probabilities(0, 0)
        self.assertAlmostEqual(a, (2 + 2**0.5) / 4)
        self.assertAlmostEqual(b, 0.5)
        noisy_a, noisy_b = noise_probabilities(0.005, 0.02)
        self.assertLess(noisy_a - noisy_b, a - b)
        self.assertGreater(noisy_a, noisy_b)

    def test_reduced_design(self):
        a, b = pilot_bounds(3170, 1989, 4096)
        d = choose_design(a, b, 200)
        self.assertGreaterEqual(d.validation_power_floor, 0.9)
        self.assertIsNone(choose_design(a, b, 200, max_pairs=d.pairs_per_batch - 1))
        with self.assertRaises(ValueError):
            choose_design(b, a, 200)

    def test_raw_bitstrings_and_fail_closed(self):
        d = choose_design(0.8, 0.51, 72)
        rows = make_schedule(d.batches_per_arm, d.pairs_per_batch, 31)
        bits = ["11" if row["arm"] else "00" for row in rows]
        self.assertTrue(validate_rows(rows, bits, d)["passed"])
        self.assertFalse(validate_rows(rows, ["11"] * len(rows), d)["passed"])
        with self.assertRaises(ValueError):
            validate_rows(rows, bits[:-1], d)
        with self.assertRaises(ValueError):
            validate_rows(rows, bits[:-1] + ["0"], d)
        with self.assertRaises(ValueError):
            validate_rows(rows[:-1] + [rows[0]], bits, d)

    def test_qpy_and_backend_smoke(self):
        self.assertEqual(make_schedule(2, 20, 31), make_schedule(2, 20, 31))
        with TemporaryDirectory() as tmp:
            out = Path(tmp) / "export"
            export(out, 2, 20, 31)
            spec = json.loads((out / "private-coordinator.json").read_text())
            with (out / "logical-circuits.qpy").open("rb") as f:
                templates = qpy.load(f)
            backend = AerSimulator()
            schedule = [templates[row["branch"]] for row in spec["rows"][:8]]
            compiled = transpile(
                schedule, backend, seed_transpiler=991, optimization_level=0
            )
            result = backend.run(
                compiled, shots=1, memory=True, seed_simulator=327
            ).result()
            self.assertTrue(result.success)
            self.assertTrue(
                all(
                    result.get_memory(i)[0] in {"00", "01", "10", "11"}
                    for i in range(8)
                )
            )
            for branch, template in enumerate(templates):
                ideal = Statevector.from_instruction(
                    template.remove_final_measurements(inplace=False)
                )
                self.assertAlmostEqual(
                    ideal.probabilities()[0],
                    Statevector.from_instruction(
                        circuit(branch, measure=False)
                    ).probabilities()[0],
                )
