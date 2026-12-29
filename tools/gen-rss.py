"""Generate the PVR Labs publications feed in a local site checkout."""

import argparse
from datetime import datetime
from email.utils import format_datetime
from html.parser import HTMLParser
import json
from pathlib import Path
import sys
from urllib.parse import quote, urljoin, urlsplit
from xml.etree import ElementTree as ET
from zoneinfo import ZoneInfo


ROOT = Path(__file__).resolve().parent.parent
SITE_URL = "https://pvrlabs.xyz/"
MEDIA_NS = "http://search.yahoo.com/mrss/"
PACIFIC = ZoneInfo("America/Los_Angeles")
PUBLICATION_SECTIONS = (
    ("articles", "Article"),
    ("self-hosting/experiments", "Experiment"),
    ("java-performance/experiments", "Experiment"),
)


class PublicationMetadata(HTMLParser):
    def __init__(self):
        super().__init__()
        self.values = {}
        self.canonical = None
        self.structured_data = []
        self.in_json_ld = False

    def handle_starttag(self, tag, attrs):
        fields = dict(attrs)
        if tag == "meta":
            key = fields.get("property") or fields.get("name") or ""
            value = (fields.get("content") or "").strip()
            if value:
                self.values.setdefault(key.lower(), value)
        elif tag == "link" and "canonical" in (fields.get("rel") or "").lower().split():
            self.canonical = self.canonical or (fields.get("href") or "").strip()
        elif tag == "script":
            self.in_json_ld = (fields.get("type") or "").lower() == "application/ld+json"

    def handle_data(self, data):
        if self.in_json_ld:
            try:
                self.structured_data.append(json.loads(data))
            except json.JSONDecodeError:
                pass

    def handle_endtag(self, tag):
        if tag == "script":
            self.in_json_ld = False

    def publication_date(self):
        return self.values.get("article:published_time") or next(
            (date for data in self.structured_data if (date := json_ld_date(data))), None
        )


def json_ld_date(data):
    if isinstance(data, dict):
        date = data.get("datePublished")
        if isinstance(date, str) and date.strip():
            return date.strip()
        return json_ld_date(data.get("@graph"))
    if isinstance(data, list):
        return next((date for item in data if (date := json_ld_date(item))), None)
    return None


def web_url(base, value):
    url = urljoin(base, value)
    parts = urlsplit(url)
    if parts.scheme not in ("https", "http") or not parts.hostname:
        raise ValueError(f"expected a web URL, got {value!r}")
    return url


def read_publications(site, section, category, now):
    directory = site / section
    for path in sorted(directory.glob("*.html")):
        if path.name == "index.html":
            continue
        parser = PublicationMetadata()
        parser.feed(path.read_text(encoding="utf-8"))
        parser.close()
        metadata = parser.values
        if "noindex" in metadata.get("robots", "").lower().replace(",", " ").split():
            continue
        date = parser.publication_date()
        missing = [key for key in ("og:title", "og:description") if key not in metadata]
        if date is None:
            missing.append("publication date")
        if missing:
            print(f"Skipping {path.name}: missing {', '.join(missing)}", file=sys.stderr)
            continue

        try:
            published = datetime.fromisoformat(date)
            if published.tzinfo is None:
                published = published.replace(tzinfo=PACIFIC)
            if published > now:
                continue
            page_url = SITE_URL + section + "/" + quote(path.name)
            url = web_url(page_url, parser.canonical or metadata.get("og:url") or page_url)
            image = metadata.get("og:image")
            image = web_url(url, image) if image else None
        except ValueError as error:
            raise ValueError(f"{path.name}: {error}") from error

        yield url, (published, metadata, image, category)


def generate_feed(site):
    for section, _ in PUBLICATION_SECTIONS:
        if not (site / section).is_dir():
            raise ValueError(f"{section} directory not found in {site}")

    now = datetime.now(PACIFIC)
    publications = {}
    for section, category in PUBLICATION_SECTIONS:
        for url, publication in read_publications(site, section, category, now):
            publications.setdefault(url, publication)

    if not publications:
        raise ValueError("no publications with complete RSS metadata")

    ET.register_namespace("media", MEDIA_NS)
    rss = ET.Element("rss", version="2.0")
    channel = ET.SubElement(rss, "channel")
    ET.SubElement(channel, "title").text = "PVR Labs"
    ET.SubElement(channel, "link").text = SITE_URL
    ET.SubElement(channel, "description").text = (
        "Self-hosting and Java performance experiments, engineering articles, and developer tools from PVR Labs."
    )

    latest = sorted(publications.items(), key=lambda item: item[1][0], reverse=True)
    for url, (published, metadata, image, category) in latest[:100]:
        item = ET.SubElement(channel, "item")
        ET.SubElement(item, "title").text = metadata["og:title"]
        ET.SubElement(item, "link").text = url
        ET.SubElement(item, "guid", isPermaLink="true").text = url
        ET.SubElement(item, "description").text = metadata["og:description"]
        ET.SubElement(item, "pubDate").text = format_datetime(published)
        ET.SubElement(item, "category").text = category
        if image:
            ET.SubElement(item, f"{{{MEDIA_NS}}}thumbnail", url=image)

    ET.indent(rss)
    return ET.tostring(rss, encoding="utf-8", xml_declaration=True) + b"\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Check whether the feed is current")
    args = parser.parse_args()
    try:
        output = ROOT / "rss.xml"
        feed = generate_feed(ROOT)
        if args.check:
            if not output.is_file() or output.read_bytes() != feed:
                parser.exit(1, "RSS feed is out of date. Run python3 tools/gen-rss.py.\n")
        else:
            output.write_bytes(feed)
    except (OSError, ValueError) as error:
        parser.exit(1, f"{parser.prog}: {error}\n")
    print(output)


if __name__ == "__main__":
    main()
