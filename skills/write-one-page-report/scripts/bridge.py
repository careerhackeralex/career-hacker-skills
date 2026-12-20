"""Split value changes exactly. CSV rows: group,q0,v0,q1,v1. Do not include totals."""
import csv
from fractions import Fraction
from pathlib import Path
import sys


def bridge(rows):
    """Hold initial unit values fixed, first at total level and then by group."""
    seen = set()
    q0 = q1 = v0 = v1 = repriced = Fraction(0)
    for name, a, b, c, d in rows:
        name = name.strip()
        if not name or name in seen:
            raise ValueError("Each group must appear once and have a name")
        seen.add(name)
        a, b, c, d = (Fraction(str(x)) for x in (a, b, c, d))
        if min(a, c) <= 0 or min(b, d) < 0:
            raise ValueError("Missing or non-comparable group: " + name)
        q0 += a
        v0 += b
        q1 += c
        v1 += d
        repriced += c * b / a
    if not seen:
        raise ValueError("No comparable groups")
    scaled = q1 * v0 / q0
    return scaled - v0, repriced - scaled, v1 - repriced


def main(path):
    with Path(path).open(encoding='utf-8-sig', newline='') as source:
        rows = csv.reader(source)
        if next(rows, []) != ['group', 'q0', 'v0', 'q1', 'v1']:
            raise ValueError("Expected CSV header group,q0,v0,q1,v1")
        changes = bridge(rows)
    for label, amount in zip(('물량', '구성', '단가', '총변화'), (*changes, sum(changes))):
        print(label, f'{float(amount):+,.2f}', f'({amount})')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('Usage: python3 bridge.py groups.csv')
    try:
        main(sys.argv[1])
    except (ValueError, OSError, ZeroDivisionError) as error:
        raise SystemExit(str(error))
