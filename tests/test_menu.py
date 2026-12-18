"""Checks for the generated static menu and local page links."""

import csv
import html
import re
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "index.html"
CANONICAL_PAGES = {"/": "index.html", **{f"/{name}": f"{name}.html" for name in ("termeni", "confidentialitate", "cookies", "companie")}}
PRODUCT_RE = re.compile(r'<article class="menu-product" data-product-id="([^"]+)">(.*?)</article>', re.S)


class PageParser(HTMLParser):
    VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.errors = []
        self.ids = set()
        self.links = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get("id"):
            if attrs["id"] in self.ids:
                self.errors.append(f"duplicate id: {attrs['id']}")
            self.ids.add(attrs["id"])
        for key in ("href", "src"):
            if attrs.get(key):
                self.links.append(attrs[key])
        if tag not in self.VOID:
            self.stack.append(tag)

    def handle_endtag(self, tag):
        if not self.stack or self.stack[-1] != tag:
            self.errors.append(f"unexpected closing tag: {tag}")
        else:
            self.stack.pop()

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)


class MenuTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.page = INDEX.read_text(encoding="utf-8")
        with (ROOT / "data/lumpis-meniu-site.csv").open(encoding="utf-8-sig", newline="") as source:
            cls.products = list(csv.DictReader(source))

    def test_every_csv_product_is_rendered_exactly_once(self):
        blocks = PRODUCT_RE.findall(self.page)
        self.assertEqual(len(blocks), len(self.products))
        rendered = dict(blocks)
        self.assertEqual(set(rendered), {product["id"] for product in self.products})
        for product in self.products:
            text = html.unescape(re.sub(r"<[^>]+>", " ", rendered[product["id"]]))
            for value in (product["produs"], product["compozitie"], f'{product["gramaj_g"]} g', f'{product["pret_restaurant_lei"]} lei'):
                self.assertIn(value, text, product["id"])
        self.assertIn("pot diferi de cele de pe platformele de livrare", self.page)

    def test_html_structure_and_local_links(self):
        for page_path in ROOT.glob("*.html"):
            parser = PageParser()
            parser.feed(page_path.read_text(encoding="utf-8"))
            self.assertFalse(parser.errors, f"{page_path.name}: {parser.errors}")
            self.assertFalse(parser.stack, f"{page_path.name}: unclosed {parser.stack}")
            for link in parser.links:
                parts = urlsplit(link)
                if parts.scheme or parts.netloc:
                    continue
                if parts.path:
                    local_path = CANONICAL_PAGES.get(parts.path, unquote(parts.path).lstrip("/")) if parts.path.startswith("/") else unquote(parts.path)
                    target = (page_path.parent / local_path).resolve()
                    self.assertTrue(target.is_file(), f"{page_path.name}: missing {link}")
                else:
                    target = page_path
                if parts.fragment:
                    target_parser = parser if target == page_path else PageParser()
                    if target != page_path:
                        target_parser.feed(target.read_text(encoding="utf-8"))
                    self.assertIn(parts.fragment, target_parser.ids, f"{page_path.name}: missing anchor {link}")

    def test_platform_links_are_restaurant_pages(self):
        self.assertIn("https://wolt.com/ro/rou/cluj-napoca/restaurant/lumpis-689088697d03fd9e204c20f9", self.page)
        self.assertIn("https://glovoapp.com/ro/ro/cluj-napoca/stores/lumpis-pizza-grill-clj", self.page)
        self.assertIn("https://new-food.bolt.eu/en/297-cluj-napoca/restaurant/5452980-lumpis", self.page)

    def test_photos_and_order_links_match_products(self):
        blocks = dict(PRODUCT_RE.findall(self.page))
        photo_ids = {"LP-001", "LP-003", "LP-005", "LP-008", "LP-010", "LP-013"}
        for product in self.products:
            product_id = product["id"]
            block = blocks[product_id]
            if product_id in photo_ids:
                self.assertIn(f'src="assets/menu/{product_id}.webp"', block)
                self.assertIn(f'alt="Fotografie: {html.escape(product["produs"], quote=True)}"', block)
            else:
                self.assertIn('src="assets/menu/placeholder.svg" alt=""', block)
            self.assertEqual(block.count('class="menu-platform '), 3, product_id)
            for platform in ("wolt", "glovo", "bolt_food"):
                self.assertIn(f'data-order-platform="{platform}"', block)
        self.assertIn('id="menuDialogOrder"', self.page)


if __name__ == "__main__":
    unittest.main()
