"""Refresh the benchmark figures in the static CoilBase PetClinic page.

Update the figures below from the linked release report, then run this script.
Update the page's snapshot links, methodology and social cover as applicable.
"""

import argparse
from datetime import date
from html import escape
from pathlib import Path

PAGE = Path(__file__).resolve().parents[1] / "coilbase/petclinic/performance/index.html"
PRODUCT = PAGE.parents[2] / "index.html"
DATE = "2026-12-27"
COILBASE = "0.5.0"
SPRING_BOOT = "4.2.1"
SUMMARY = (
    ("Database-backed readiness", 2.28, 14.38, "s", 16),
    ("Quiet application RSS", 125.62, 298.84, "MiB", 320),
    ("Deployment size", 9.39, 63.71, "MiB", 70),
)
LATENCY = (
    ("Welcome page", 1.94, 7.66),
    ("Owner search form", 1.96, 9.33),
    ("Owner search", 12.26, 34.54),
    ("Owner details", 6.91, 22.71),
    ("Owner edit form", 6.72, 21.55),
    ("New pet form", 7.98, 42.81),
    ("Vet HTML", 2.05, 13.63),
    ("Vet JSON", 2.92, 5.55),
)


def table(caption, rows, axis=""):
    lines = [
        '<table class="benchmark-table">',
        f'    <caption>{caption}</caption>',
        '    <thead><tr><th scope="col">Measurement</th>'
        '<th scope="col">CoilBase</th><th scope="col">Spring Boot</th>'
        f'<td class="benchmark-axis" aria-hidden="true">{axis}</td></tr></thead>',
        '    <tbody>',
    ]
    for name, coil, spring, unit, maximum in rows:
        lines.extend([
            '        <tr>',
            f'            <th scope="row">{escape(name)}</th>',
            f'            <td>{coil:.2f} {unit}</td>',
            f'            <td>{spring:.2f} {unit}</td>',
            '            <td class="benchmark-plot" aria-hidden="true">',
            f'                <svg viewBox="0 0 {maximum} 24" preserveAspectRatio="none">',
            f'                    <rect class="coilbase-bar" width="{coil}" height="9" />',
            f'                    <rect class="spring-bar" y="14" width="{spring}" height="9" />',
            '                </svg>',
            '            </td>',
            '        </tr>',
        ])
    lines.extend(['    </tbody>', '</table>'])
    return "\n".join(lines)


def replace_block(page, name, content):
    start = f"<!-- {name}:start -->\n"
    end = f"\n<!-- {name}:end -->"
    before, block = page.split(start, 1)
    _, after = block.split(end, 1)
    return before + start + content + end + after


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    original = PAGE.read_text()
    ratios = [spring / coil for _, coil, spring in LATENCY]
    _, startup_coil, startup_spring, *_ = SUMMARY[0]
    _, rss_coil, rss_spring, *_ = SUMMARY[1]
    _, size_coil, size_spring, *_ = SUMMARY[2]
    measured = date.fromisoformat(DATE)
    display_date = f"{measured:%B} {measured.day}, {measured.year}"
    page = replace_block(original, "hero-results", f"""<p class="benchmark-version">CoilBase {COILBASE} vs Spring Boot {SPRING_BOOT} <span aria-hidden="true">/</span> <time datetime="{DATE}">{display_date}</time></p>
<ul class="benchmark-highlights">
    <li><strong>{startup_spring / startup_coil:.1f}x</strong> faster database-backed startup</li>
    <li><strong>{1 - rss_coil / rss_spring:.0%}</strong> less application memory</li>
    <li><strong>{1 - size_coil / size_spring:.0%}</strong> smaller deployment</li>
    <li><strong>{sum(ratio > 1 for ratio in ratios)} of {len(ratios)}</strong> measured endpoints with lower median latency</li>
</ul>""")
    page = replace_block(page, "summary-results", table("Measured values", SUMMARY))
    latency_table = table(
        "Median latency by endpoint",
        [(name, coil, spring, "ms", 50) for name, coil, spring in LATENCY],
        '<div><span>0</span><span>50 ms</span></div>',
    )
    page = replace_block(
        page, "latency-results",
        f"<p>Spring Boot's median latency was {min(ratios):.1f}x to {max(ratios):.1f}x as high "
        "across the eight measured endpoints. Each launch contributes its median for each endpoint.</p>\n"
        + latency_table,
    )
    product_original = PRODUCT.read_text()
    product = replace_block(product_original, "product-results", f"""            <div>
                <h2 id="benchmark-title">Built for resource-efficient Java</h2>
                <p>The Spring PetClinic rewrite with CoilBase, Jex, and Jdbi used <strong>{1 - rss_coil / rss_spring:.0%} less median application RSS</strong> and had an <strong>{1 - size_coil / size_spring:.0%} smaller deployment</strong>, including runtime libraries.</p>
                <p><a href="/coilbase/petclinic/performance/">View the Spring PetClinic rewrite benchmark</a></p>
                <p><a href="/java-performance/experiments/framework-benchmarks-v3-1.html">Java framework benchmarks on a 512 MiB VPS</a></p>
            </div>
            <figure>
                <h3>PetClinic median application RSS</h3>
                <dl class="rss-chart">
                    <dt>Spring Boot + Hibernate <strong>{rss_spring:.2f} MiB</strong></dt>
                    <dd><span style="width: 100%"></span></dd>
                    <dt>CoilBase + Jex + Jdbi <strong>{rss_coil:.2f} MiB</strong></dt>
                    <dd><span style="width: {rss_coil / rss_spring:.2%}"></span></dd>
                </dl>
                <figcaption>Same 1 GiB Linux VM, HotSpot heap settings, and matching PostgreSQL fixtures. Each of four launches per application ran a serial read workload followed by ten quiet seconds. RSS covers the application process during the quiet period.</figcaption>
            </figure>""")
    for path, before, after in ((PAGE, original, page), (PRODUCT, product_original, product)):
        if before == after:
            continue
        if args.check:
            parser.exit(1, f"PetClinic performance figures are out of date in {path.name}.\n")
        path.write_text(after)


if __name__ == "__main__":
    main()
