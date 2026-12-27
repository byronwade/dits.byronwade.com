"""Offline implementation of the immutable DITS-INV-0004 registration."""
from decimal import Decimal
from fractions import Fraction


def exact(value):
    """Preserve aggregate rational results without changing Python's integer guard."""
    if not isinstance(value, Fraction):
        return str(value)
    # Unlike decoding arbitrary input, these are bounded sums of verified
    # byte ratios. The common denominator can exceed 4,300 decimal digits.
    numerator = format(Decimal(value.numerator), "f")
    return numerator if value.denominator == 1 else numerator+"/"+format(Decimal(value.denominator), "f")
