import importlib.util
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("sync_self_hosting", ROOT / "tools/sync-self-hosting.py")
sync = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sync)


def entry(block):
    parsed = sync.EntryParser()
    parsed.feed(block)
    return parsed, block


class SynchronizationTests(unittest.TestCase):
    def test_merge_keeps_article_copy_and_unions_topics_and_evidence(self):
        article = entry('''<article class="article-entry" data-tags="self-hosting java">
          <h2><a href="/articles/example.html">Article title</a></h2>
          <div class="article-meta"><time datetime="2026-01-01">January 1, 2026</time></div>
          <p>Article description</p><a href="https://example.org/existing">Existing link</a></article>''')
        research = entry('''<article class="article-entry" data-tags="self-hosting databases benchmarks">
          <h2><a href="/articles/example.html">Different research title</a></h2>
          <div class="article-meta"><time datetime="2025-01-01">January 1, 2025</time></div>
          <p>Different research description</p>
          <p class="article-evidence"><a href="https://example.org/existing">Existing</a>
          <a href="https://example.org/evidence">Evidence</a>
          <a href="https://example.org/evidence">Repeated evidence</a></p></article>''')
        merged, block = sync.merge_duplicate(article, research)
        self.assertEqual(merged.title, "Article title")
        self.assertEqual(merged.date, "2026-01-01")
        self.assertIn("Article description", block)
        self.assertNotIn("Different research description", block)
        self.assertEqual(set(merged.tags), {"self-hosting", "java", "databases", "benchmarks"})
        self.assertEqual(block.count('href="https://example.org/evidence"'), 1)
        self.assertEqual(block.count('href="https://example.org/existing"'), 1)
        _, repeated = sync.merge_duplicate((merged, block), research)
        self.assertEqual(repeated, block)

    def test_rejects_unknown_and_empty_explicit_topics(self):
        for topics in ("java database", "database", ""):
            with self.subTest(topics=topics), tempfile.TemporaryDirectory() as directory:
                source = Path(directory) / "index.html"
                source.write_text(f'''<article class="lab-entry" data-self-hosting="{topics}" data-tags="java">
                    <h3><a href="/articles/example.html">Example</a></h3></article>''')
                with patch.object(sync, "EXPERIMENT_SOURCE", source):
                    with self.assertRaisesRegex(ValueError, "Invalid self-hosting topics"):
                        sync.indexed_research_entries(set())

    def test_duplicate_article_collects_evidence_without_extra_selection(self):
        url = "/articles/spring-boot-jdbc-pool-reclaim.html"
        matches = [(item, block) for item, block in sync.indexed_research_entries({url}) if item.url == url]
        self.assertEqual(len(matches), 1)
        self.assertIn("java/jdbc-pool-reclaim", matches[0][1])


if __name__ == "__main__":
    unittest.main()
