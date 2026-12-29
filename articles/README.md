# Article listing publication workflow

Maintain listing entries in `articles/index.html` as the authoritative source
for titles, descriptions, publication dates, authors, URLs, and tags. Keep the
main index in its existing order and preserve its existing tags and filters.

For each new article, evaluate whether it is useful to people running
resource-efficient applications or infrastructure. If it is, add
`self-hosting` to the entry's `data-tags`, together with the applicable topic
tags: `java`, `databases`, `monitoring`, `infrastructure`, and `benchmarks`.
Articles can have more than one topic. Preserve existing tags, including `vps`.

After adding or changing an entry, run `python3 tools/sync-self-hosting.py` from
the repository root and include the generated hub changes. Before publishing,
run `python3 tools/sync-self-hosting.py --check` to verify the listing, filter
counts, and structured data are synchronized.

For each new or updated experiment, evaluate its self-hosting relevance too.
On selected entries in `java-performance/experiments/index.html`, add
`data-self-hosting` with the applicable hub topic tags. Keep the existing
`data-tags`, visible labels, titles, descriptions, dates, and evidence links.
The sync reads that index and the publication page's canonical URL and
structured author, and labels standalone experiment entries automatically.
An article indexed in both places appears only once, using the article index
copy while merging topics and distinct evidence links from the experiment
index. Unknown or empty `data-self-hosting` topics fail synchronization. Run
synchronization and its check after changing either inventory or a
selected publication's author or canonical metadata.

## Self-hosting experiments

Keep infrastructure experiments and their images under
`self-hosting/experiments/`. Add an entry to that directory's index using
the existing article-entry markup, the `experiments` and `self-hosting` tags
and relevant topic tags. Include the evidence link and update the sitemap.
Run both generators and checks described here. The hub combines these entries
with selected Java experiments under the Experiments filter.

## RSS feed

After publishing or updating an article or experiment, run
`python3 tools/gen-rss.py` from the repository root and review the `rss.xml`
diff. Run `python3 tools/gen-rss.py --check` before publication to verify it is
current.

The feed includes up to 100 publications combined, newest first, categorized
as Article or Experiment. Each requires `og:title`, `og:description`, and an
ISO 8601 publication date from `article:published_time` or JSON-LD
`datePublished`. The canonical URL identifies each item. The generator falls
back to `og:url` or the page URL and includes `og:image` when available.
Date-only values and timestamps without an offset use Pacific time. Index pages,
pages marked `noindex`, future publications, and duplicate URLs are omitted.
Missing required metadata is reported. Malformed publication dates and an empty
feed produce errors.
