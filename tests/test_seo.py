"""Check that public routes and SEO metadata agree with the sitemap."""

import json
import re
import unittest
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://lumpispizza.com"
PAGES = {
    "index.html": "/",
    "termeni.html": "/termeni",
    "confidentialitate.html": "/confidentialitate",
    "cookies.html": "/cookies",
    "companie.html": "/companie",
}


class MetadataParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = {"canonical": [], "og:url": [], "twitter:url": []}
        self.links = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "link" and attrs.get("rel") == "canonical":
            self.urls["canonical"].append(attrs.get("href"))
        if tag == "meta" and attrs.get("property") == "og:url":
            self.urls["og:url"].append(attrs.get("content"))
        if tag == "meta" and attrs.get("name") == "twitter:url":
            self.urls["twitter:url"].append(attrs.get("content"))
        if tag == "a":
            self.links.append(attrs.get("href", ""))


class SeoTest(unittest.TestCase):
    def test_sitemap_contains_exactly_the_canonical_routes(self):
        sitemap = ET.parse(ROOT / "sitemap.xml")
        locations = [node.text for node in sitemap.findall(".//{*}loc")]
        self.assertEqual(locations, [ORIGIN + route for route in PAGES.values()])

    def test_page_metadata_and_internal_routes(self):
        for filename, route in PAGES.items():
            with self.subTest(page=filename):
                source = (ROOT / filename).read_text(encoding="utf-8")
                parser = MetadataParser()
                parser.feed(source)
                for values in parser.urls.values():
                    self.assertEqual(values, [ORIGIN + route])
                for link in parser.links:
                    self.assertNotRegex(link, r"(?:^|/)\w+\.html(?:#|$)")
                for block in re.findall(r'<script type="application/ld\+json">(.*?)</script>', source, re.S):
                    data = json.loads(block)
                    if "url" in data:
                        self.assertEqual(data["url"], ORIGIN + route)

    def test_consent_banner_links_to_canonical_cookies_route(self):
        source = (ROOT / "consent-analytics.js").read_text(encoding="utf-8")
        self.assertIn('href="/cookies"', source)


if __name__ == "__main__":
    unittest.main()
