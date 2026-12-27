"""Offline R01 arithmetic on the pinned EXCLUDED rehearsal only."""
import json
import os
from pathlib import Path
import sys


def main():
    if not sys.flags.isolated:
        sys.exit("Use python -B -I for isolated verification.")
    for key in ("OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS", "OMP_NUM_THREADS", "BLIS_NUM_THREADS"):
        os.environ[key] = "1"
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from recovery import inputs
    from observations import check_attempts, decision_cost_evidence, inspect_inventory
    from planning import lineage, stress
    from residency import known_answers
    from secondary import verify

    archive = inputs()
    results = dict(scope="EXCLUDED-SOFTWARE-ONLY", authorization=False, api_requests=0,
                   inventory=inspect_inventory(archive), observation_checks=check_attempts(archive),
                   serialized=decision_cost_evidence(archive), lineage=lineage(), synthetic_ticks=known_answers(), schedule=stress(archive),
                   secondary=verify(archive))
    import numpy
    from threadpoolctl import threadpool_info

    results["runtime"] = dict(python=sys.version.split()[0], numpy=numpy.__version__,
                              threads=[m["num_threads"] for m in threadpool_info()])
    if set(results["runtime"]["threads"]) != {1}:
        raise RuntimeError("Unexpected numerical threading")
    alerts = results["secondary"]["comparisons"]["alerts"]
    results["status"] = "HOLD: numerical discrepancy" if alerts else "software checks only"
    print(json.dumps(results, sort_keys=True, allow_nan=False))
    if alerts:
        sys.exit(2)


if __name__ == "__main__":
    main()
