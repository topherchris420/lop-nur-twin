"""Deliberately reverse delivery summation order in memory to exercise the zero-tolerance comparator."""
import argparse
import json
import subprocess
from pathlib import Path

from integrator_check import Runner, Setup, baseline_lif, candidate_lif, data_root, diff_states, diff_trials
from reviewed_controller import BASE


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    baseline, info = baseline_lif(BASE)
    # The baseline module came from git show, so inspect cannot read its synthetic filename.
    source = subprocess.check_output(["git", "show", f"{BASE}:fly-neural/fly_neural/lif.py"],
                                     cwd=Path(__file__).parent, text=True)
    expected = "np.add.at(state.g, tgt, w)"
    if source.count(expected) != 1:
        raise RuntimeError("unexpected baseline")
    exec(compile(source.replace(expected, "np.add.at(state.g, tgt[::-1], w[::-1])"),
                 "<diagnostic reversed delivery>", "exec"), baseline.__dict__)
    setup = Setup("banc-v3-pr226", data_root())
    altered, unchanged = Runner(baseline, setup, True), Runner(candidate_lif, setup, True)
    for window in range(1, 101):
        ta, ra = altered.step()
        tb, rb = unchanged.step()
        diff = diff_states(altered.state.to_arrays(), unchanged.state.to_arrays())
        if diff:
            record = {"mutation": "reversed delivery summation, diagnostic baseline only",
                      "original_baseline": info, "model_pin": setup.model_pin, "detected_window_one_based": window,
                      "state_difference": diff, "trial_difference": diff_trials(ta, tb), "readout_difference": ra != rb}
            with args.out.open("x") as f:
                json.dump(record, f, indent=1)
                f.write("\n")
            return
    raise RuntimeError("negative control failed to detect the perturbed summation order")


if __name__ == "__main__":
    main()
