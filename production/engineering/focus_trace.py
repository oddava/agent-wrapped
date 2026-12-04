"""Retain Chromium timeline events around startup and the story cuts."""

import gzip
import re
import sys
from pathlib import Path


def focus_trace(path: Path) -> None:
    time_field = re.compile(r'"ts":(\d+)')
    duration_field = re.compile(r'"dur":(\d+)')
    marks = []
    with gzip.open(path, "rt", encoding="utf-8") as trace:
        for line in trace:
            if '"name":"scene:' in line:
                marks.append(int(time_field.search(line)[1]))
    assert len(marks) == 9, f"Expected all nine story marks in {path}"
    windows = [(marks[0] - 6_000_000, marks[0] + 1_200_000)]
    windows.extend((mark - 100_000, mark + 1_200_000) for mark in marks[1:])

    temporary = path.with_suffix(".focused.gz")
    with gzip.open(path, "rt", encoding="utf-8") as trace, gzip.open(
        temporary, "wt", encoding="utf-8", compresslevel=6
    ) as output:
        output.write('{"traceEvents":[\n')
        first = True
        for line in trace:
            if not line.startswith('{"args":'):
                continue
            time = time_field.search(line)
            if not time:
                continue
            start = int(time[1])
            duration = duration_field.search(line)
            end = start + (int(duration[1]) if duration else 0)
            metadata = '"ph":"M"' in line
            if metadata or any(start <= after and end >= before for before, after in windows):
                if not first:
                    output.write(',\n')
                output.write(line.rstrip().rstrip(','))
                first = False
        output.write('\n]}\n')
    temporary.replace(path)


for argument in sys.argv[1:]:
    focus_trace(Path(argument))
