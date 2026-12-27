"""Private operator surface over V1's ledger and immutable evidence."""
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parents[1]
ROOT = HERE.parent
# The original V1 scripts are siblings with absolute imports. Keep their
# source fingerprint and historical reproduction command unchanged.
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))
