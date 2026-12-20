"""Before-and-after chart for the protocol v3 observability reference.

Values are two-round arithmetic means from
experiments-private/.../v3-observability-reference/rounds.csv.
"""

from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "java-performance/experiments/img/framework-benchmarks-v3-1/changes.svg"

STACKS = ["Jex", "Spring Boot", "Quarkus", "Micronaut", "Helidon", "Go", "Rust"]
# peak RSS MiB, guest CPU percentage points, p99 ms, min MemAvailable MiB
DELTAS = [
    (0.447, -0.504, -0.030, -8.151),
    (-13.564, -2.251, -0.402, 19.578),
    (10.352, 0.903, 0.159, -19.951),
    (6.666, 3.912, 0.501, -16.035),
    (21.033, 2.096, 0.370, -21.914),
    (-0.039, -1.586, -0.072, -3.019),
    (0.051, 1.585, -0.178, 0.397),
]

PANELS = [
    (0, "Peak application RSS", "MiB", "lower is better", 25, 0),
    (1, "Guest CPU non-idle", "percentage points", "lower is better", 5, 1),
    (2, "Sustained p99", "ms", "lower is better", 1, 2),
    (3, "Minimum guest MemAvailable", "MiB", "higher is better", 30, 3),
]


def fmt(value, column):
    if column == 2 or abs(value) < 1:
        return f"{value:+.2f}"
    return f"{value:+.1f}"


def panel(index, title, unit, preference, scale, column):
    col = index % 2
    row = index // 2
    x = 36 + col * 574
    y = 128 + row * 400
    parts = [
        f'<rect x="{x}" y="{y}" width="554" height="380" rx="12" fill="white"/>',
        f'<text x="{x + 20}" y="{y + 34}" font-size="22" font-weight="700">{title}</text>',
        f'<text x="{x + 534}" y="{y + 34}" font-size="16" text-anchor="end">{preference}</text>',
        f'<text x="{x + 20}" y="{y + 58}" font-size="15" fill="#4d6272">Change in the two-round mean, {unit}</text>',
    ]
    axis = x + 330
    top = y + 84
    reach = 135
    parts.append(f'<line x1="{axis}" y1="{top - 6}" x2="{axis}" y2="{top + 252}" stroke="#d5dee6"/>')
    for i, (name, delta) in enumerate(zip(STACKS, DELTAS)):
        value = delta[column]
        by = top + i * 36
        width = abs(value) / scale * reach
        if width < 1.2 and value != 0:
            width = 1.2
        if value >= 0:
            bx = axis
            color = "#176b76"
            label_x = min(axis + width + 8, x + 530)
            anchor = "start"
        else:
            bx = axis - width
            color = "#8a4b3c"
            label_x = axis + 8
            anchor = "start"
        parts.append(f'<text x="{x + 16}" y="{by + 14}" font-size="16">{name}</text>')
        parts.append(f'<rect x="{bx:.2f}" y="{by}" width="{width:.2f}" height="16" fill="{color}"/>')
        parts.append(
            f'<text x="{label_x:.2f}" y="{by + 13}" font-size="15" text-anchor="{anchor}">{fmt(value, column)}</text>'
        )
    return "\n".join(parts)


def main():
    body = "\n".join(panel(*item) for item in PANELS)
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 940" role="img" aria-labelledby="title desc">
<title id="title">Framework Benchmarks v3.0 to v3.1</title>
<desc id="desc">Change from the December 14 v3.0 reference to the December 19 v3.1 reference. Each value is the difference of two-round means. Teal bars are increases and brown bars are decreases.</desc>
<rect width="1200" height="940" fill="#f0f5fa"/>
<g font-family="Arial, Helvetica, sans-serif" fill="#12283e">
<text x="36" y="46" font-size="32" font-weight="700">v3.0 to v3.1 under the same protocol</text>
<text x="36" y="78" font-size="18">Two-round means · 1 vCPU · 512 MiB · 100 RPS sustained · no metrics scraping</text>
<rect x="36" y="96" width="16" height="16" fill="#176b76"/><text x="58" y="110" font-size="16">Increase</text>
<rect x="160" y="96" width="16" height="16" fill="#8a4b3c"/><text x="182" y="110" font-size="16">Decrease</text>
{body}
</g>
</svg>
'''
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(svg)
    print(OUT)


if __name__ == "__main__":
    main()
