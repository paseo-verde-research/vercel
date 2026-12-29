#!/usr/bin/env python3
"""Synchronize the static self-hosting listing from publication indexes."""

import argparse
import html
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "articles/index.html"
EXPERIMENT_SOURCE = ROOT / "java-performance/experiments/index.html"
TARGET = ROOT / "self-hosting/index.html"
PUBLICATION_TYPE_FILTERS = {"experiments": "Experiments"}
TOPIC_FILTERS = {
    "java": "Java",
    "databases": "Databases",
    "monitoring": "Monitoring",
    "infrastructure": "Infrastructure",
    "benchmarks": "Benchmarks",
}
FILTERS = {"all": "All", **PUBLICATION_TYPE_FILTERS, **TOPIC_FILTERS}


class EntryParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tags = []
        self.url = ""
        self.title = ""
        self.date = ""
        self.in_title = False
        self.in_link = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "article":
            self.tags = attrs.get("data-tags", "").split()
        elif tag == "h2":
            self.in_title = True
        elif tag == "a" and self.in_title:
            self.url = attrs.get("href", "")
            self.in_link = True
        elif tag == "time" and not self.date:
            self.date = attrs.get("datetime", "")

    def handle_endtag(self, tag):
        if tag == "h2":
            self.in_title = False
        elif tag == "a":
            self.in_link = False

    def handle_data(self, data):
        if self.in_title and self.in_link:
            self.title += data


def replace_region(page, name, content):
    start = f"<!-- {name}:start -->"
    end = f"<!-- {name}:end -->"
    if page.count(start) != 1 or page.count(end) != 1:
        raise ValueError(f"Missing or repeated {name} markers")
    before, rest = page.split(start, 1)
    _, after = rest.split(end, 1)
    return before + start + "\n" + content + "\n    " + end + after


def indexed_research_entries(selected_urls):
    """Use the experiment index for listing copy and the page for authorship."""
    source = EXPERIMENT_SOURCE.read_text(encoding="utf-8")
    blocks = re.findall(r'<article class="lab-entry"\s.*?</article>', source, re.DOTALL)
    entries = []
    for block in blocks:
        topics = re.search(r'data-self-hosting="([^"]*)"', block)
        heading = re.search(r'<h3><a href="([^"]+)">(.*?)</a></h3>', block, re.DOTALL)
        if not topics and (not heading or heading.group(1) not in selected_urls):
            continue
        assigned_topics = topics.group(1).split() if topics else []
        unknown = set(assigned_topics) - TOPIC_FILTERS.keys()
        if topics and (unknown or not assigned_topics):
            url = heading.group(1) if heading else "unknown publication"
            raise ValueError(f"Invalid self-hosting topics for {url}: {', '.join(sorted(unknown)) or '(empty)'}")
        date = re.search(r'<time datetime="(\d{4}-\d{2}-\d{2})">(.*?)</time>', block, re.DOTALL)
        description = re.search(r'</p>\s*<p>(.*?)</p>', block, re.DOTALL)
        tag_display = re.search(r'<div class="lab-entry-tags"[^>]*>(.*?)</div>', block, re.DOTALL)
        if not all((heading, date, description, tag_display)):
            raise ValueError("A selected research entry is missing listing metadata")
        url, title = heading.groups()
        if not url.startswith(("/articles/", "/java-performance/experiments/")) or ".." in url:
            raise ValueError(f"Invalid publication URL: {url}")
        page = (ROOT / url.lstrip("/")).read_text(encoding="utf-8")
        canonical = re.search(r'<link rel="canonical" href="([^"]+)"', page)
        if not canonical or canonical.group(1) != "https://pvrlabs.xyz" + url:
            raise ValueError(f"Unexpected canonical URL for {url}")
        schemas = re.findall(r'<script type="application/ld\+json">(.*?)</script>', page, re.DOTALL)
        authors = [json.loads(schema).get("author") for schema in schemas]
        author = next((a for a in authors if isinstance(a, dict) and a.get("name") and a.get("url")), None)
        if not author:
            raise ValueError(f"Missing structured author for {url}")
        labels = re.findall(r'<span>(.*?)</span>', tag_display.group(1), re.DOTALL)
        if url.startswith("/java-performance/experiments/"):
            labels.insert(0, "Experiment")
        source_tags = re.search(r'data-tags="([^"]+)"', block)
        if not source_tags:
            raise ValueError(f"Missing source topics for {url}")
        tags = list(dict.fromkeys(source_tags.group(1).split() + ["self-hosting"] + assigned_topics))
        if url.startswith("/java-performance/experiments/"):
            tags.append("experiments")
        if topics and not assigned_topics:
            raise ValueError(f"No hub topic assigned to {url}")
        evidence = re.search(r'<p class="lab-entry-links">(.*?)</p>', block, re.DOTALL)
        links = []
        if evidence:
            for link in re.findall(r'<a\s+[^>]*href="[^"]+"[^>]*>.*?</a>', evidence.group(1), re.DOTALL):
                href = re.search(r'href="([^"]+)"', link).group(1)
                if href != url:
                    links.append(link)
        evidence_html = ('<p class="article-evidence">' + ' &middot; '.join(links) + '</p>') if links else ''
        label_html = ''.join('<span>' + label + '</span>' for label in labels)
        result = (f'<article class="article-entry" data-tags="{html.escape(" ".join(tags), quote=True)}">'
                  f'<div class="article-tags" aria-label="Article topics">{label_html}</div>'
                  f'<h2><a href="{html.escape(url, quote=True)}">{title}</a></h2>'
                  f'<div class="article-meta"><time datetime="{date.group(1)}">{date.group(2)}</time> &middot; '
                  f'<a href="{html.escape(author["url"], quote=True)}">{html.escape(author["name"])}</a></div>'
                  f'<p>{description.group(1)}</p>{evidence_html}</article>')
        entry = EntryParser()
        entry.feed(result)
        entries.append((entry, result))
    return entries


def merge_duplicate(article, research):
    """Keep article copy while merging research tags and unique evidence links."""
    article_entry, article_block = article
    research_entry, research_block = research
    tags = list(dict.fromkeys(article_entry.tags + research_entry.tags))
    article_block = re.sub(
        r'data-tags="[^"]*"',
        lambda _: 'data-tags="' + html.escape(" ".join(tags), quote=True) + '"',
        article_block, count=1,
    )
    evidence = re.search(r'<p class="article-evidence">(.*?)</p>', research_block, re.DOTALL)
    existing_urls = {html.unescape(url) for url in re.findall(r'href="([^"]+)"', article_block)}
    links = []
    if evidence:
        for link in re.findall(r'<a\s+[^>]*href="[^"]+"[^>]*>.*?</a>', evidence.group(1), re.DOTALL):
            url = html.unescape(re.search(r'href="([^"]+)"', link).group(1))
            if url not in existing_urls:
                links.append(link)
                existing_urls.add(url)
    if links:
        evidence_html = '<p class="article-evidence">' + ' &middot; '.join(links) + '</p>'
        article_block = article_block.replace('</article>', evidence_html + '</article>', 1)
    merged = EntryParser()
    merged.feed(article_block)
    return merged, article_block


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Check whether the generated hub is current")
    args = parser.parse_args()
    source = SOURCE.read_text(encoding="utf-8") + (ROOT / "self-hosting/experiments/index.html").read_text(encoding="utf-8")
    blocks = re.findall(r'<article class="article-entry"\s.*?</article>', source, re.DOTALL)
    entries = []
    for block in blocks:
        entry = EntryParser()
        entry.feed(block)
        if "self-hosting" not in entry.tags:
            continue
        if not (entry.url.startswith(("/articles/", "/self-hosting/experiments/")) and entry.title.strip() and re.fullmatch(r"\d{4}-\d{2}-\d{2}", entry.date)):
            raise ValueError("A self-hosting entry is missing its article URL, title, or publication date")
        if not set(entry.tags).intersection(TOPIC_FILTERS):
            raise ValueError(f"No hub topic assigned to {entry.url}")
        entries.append((entry, block))
    if len({entry.url for entry, _ in entries}) != len(entries):
        raise ValueError("The article inventory has duplicate URLs")
    positions = {entry.url: index for index, (entry, _) in enumerate(entries)}
    for entry, block in indexed_research_entries(set(positions)):
        if entry.url in positions:
            index = positions[entry.url]
            entries[index] = merge_duplicate(entries[index], (entry, block))
        else:
            positions[entry.url] = len(entries)
            entries.append((entry, block))
    if not entries or len({e.url for e, _ in entries}) != len(entries):
        raise ValueError("The self-hosting inventory is empty or has duplicate URLs")
    canonicals = set()
    for entry, _ in entries:
        publication = (ROOT / entry.url.lstrip("/")).read_text(encoding="utf-8")
        canonical = re.search(r'<link rel="canonical" href="([^"]+)"', publication)
        if not canonical or canonical.group(1) != "https://pvrlabs.xyz" + entry.url:
            raise ValueError(f"Unexpected canonical URL for {entry.url}")
        if canonical.group(1) in canonicals:
            raise ValueError(f"Duplicate canonical URL for {entry.url}")
        canonicals.add(canonical.group(1))
    entries.sort(key=lambda item: item[0].date, reverse=True)
    counts = {topic: len(entries) if topic == "all" else sum(topic in e.tags for e, _ in entries) for topic in FILTERS}
    buttons = []
    for topic, label in FILTERS.items():
        active = topic == "all"
        buttons.append(f'        <button type="button" class="article-filter{" active" if active else ""}" data-filter="{topic}" aria-pressed="{str(active).lower()}">{label} <span data-article-count>({counts[topic]})</span></button>')
    items = [{"@type": "ListItem", "position": index, "url": "https://pvrlabs.xyz" + entry.url, "name": html.unescape(entry.title.strip())} for index, (entry, _) in enumerate(entries, 1)]
    structured = {"@context": "https://schema.org", "@type": "CollectionPage", "name": "Efficient Self-Hosting", "url": "https://pvrlabs.xyz/self-hosting/", "isPartOf": {"@type": "WebSite", "name": "PVR Labs", "url": "https://pvrlabs.xyz/"}, "mainEntity": {"@type": "ItemList", "numberOfItems": len(items), "itemListElement": items}}
    page = TARGET.read_text(encoding="utf-8")
    page = replace_region(page, "self-hosting-structured-data", '    <script type="application/ld+json">' + json.dumps(structured, ensure_ascii=True, separators=(",", ":")).replace("<", "\\u003c") + '</script>')
    page = replace_region(page, "self-hosting-filters", "\n".join(buttons))
    page = replace_region(page, "self-hosting-entries", "\n\n".join("            " + block for _, block in entries))
    if args.check:
        if page != TARGET.read_text(encoding="utf-8"):
            print("Self-hosting hub is out of date. Run python3 tools/sync-self-hosting.py.", file=sys.stderr)
            return 1
    else:
        TARGET.write_text(page, encoding="utf-8")
    print(", ".join(f"{topic}: {counts[topic]}" for topic in FILTERS))
    return 0


if __name__ == "__main__":
    sys.exit(main())
