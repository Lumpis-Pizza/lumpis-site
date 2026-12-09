"""Build the static, crawlable menu in index.html from the restaurant CSV.

Optional product photos live at assets/menu/LP-001.webp (or .jpg/.jpeg/.png).
Run: python3 scripts/build-menu.py
"""

import csv
import html
from collections import defaultdict
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
CSV = ROOT / "data/lumpis-meniu-site.csv"
INDEX = ROOT / "index.html"
IMAGE_DIR = ROOT / "assets/menu"
PLACEHOLDER = "assets/menu/placeholder.svg"
RESTAURANT_ORDER_URLS = {
    "wolt": "https://wolt.com/ro/rou/cluj-napoca/restaurant/lumpis-689088697d03fd9e204c20f9",
    "glovo": "https://glovoapp.com/ro/ro/cluj-napoca/stores/lumpis-pizza-grill-clj",
    "bolt_food": "https://new-food.bolt.eu/en/297-cluj-napoca/restaurant/5452980-lumpis",
}
# Add optional per-product URLs here, keyed by CSV ID and platform. Only real URLs.
PRODUCT_ORDER_URLS = {}
PLATFORM_LABELS = {"wolt": "Wolt", "glovo": "Glovo", "bolt_food": "Bolt Food"}


def esc(value):
    return html.escape(str(value), quote=True)


def product_image(product_id):
    for extension in ("webp", "jpg", "jpeg", "png"):
        candidate = IMAGE_DIR / f"{product_id}.{extension}"
        if candidate.is_file():
            return f"assets/menu/{candidate.name}", True
    return PLACEHOLDER, False


def order_links(product_id):
    links = []
    for platform, label in PLATFORM_LABELS.items():
        url = PRODUCT_ORDER_URLS.get(product_id, {}).get(platform) or RESTAURANT_ORDER_URLS.get(platform)
        if url and url.startswith("https://"):
            links.append(
                f'<a class="menu-platform menu-platform--{platform}" href="{esc(url)}" '
                f'data-order-platform="{platform}" target="_blank" rel="noopener noreferrer" '
                f'aria-label="Comandă pe {label} (se deschide într-o filă nouă)">{label}</a>'
            )
    return links


with CSV.open(encoding="utf-8-sig", newline="") as source:
    products = list(csv.DictReader(source))

required = {"id", "categorie", "produs", "compozitie", "gramaj_g", "pret_restaurant_lei"}
if not products or set(products[0]) != required:
    raise SystemExit("Unexpected menu CSV columns or empty menu")
if len({product["id"] for product in products}) != len(products):
    raise SystemExit("Duplicate product IDs in menu CSV")

categories = defaultdict(list)
for product in products:
    if not all(product.values()):
        raise SystemExit(f"Incomplete product: {product['id']}")
    categories[product["categorie"]].append(product)

lines = [
    '        <section class="menu section" id="meniu" aria-labelledby="menu-title">',
    '          <div class="container">',
    '            <div class="section-heading">',
    '              <div><p class="section-kicker">Meniul restaurantului</p><h2 id="menu-title">Alege ce ți-e poftă.</h2></div>',
    '              <p class="section-note">Prețurile afișate sunt cele din restaurant și pot diferi de cele de pe platformele de livrare.</p>',
    '            </div>',
    '            <div class="menu-toolbar">',
    '              <label class="menu-search-label" for="menuSearch">Caută în meniu</label>',
    '              <input id="menuSearch" class="menu-search" type="search" placeholder="Caută un produs..." autocomplete="off" />',
    '              <div class="menu-filters" aria-label="Filtre meniu">',
    '                <button class="filter-btn active" type="button" data-filter="all" aria-pressed="true">Toate</button>',
]
for index, category in enumerate(categories):
    lines.append(f'                <button class="filter-btn" type="button" data-filter="category-{index}" aria-pressed="false">{esc(category)}</button>')
lines += [
    '              </div>',
    '              <p id="menuResults" class="menu-results" role="status" aria-live="polite"></p>',
    '            </div>',
    '            <div class="menu-categories">',
]
for index, (category, items) in enumerate(categories.items()):
    lines += [
        f'              <section class="menu-category" data-category="category-{index}" aria-labelledby="menu-category-{index}">',
        f'                <div class="menu-category-heading"><h3 id="menu-category-{index}">{esc(category)}</h3><span>{len(items)} produse</span></div>',
        '                <div class="menu-products">',
    ]
    for product in items:
        image, has_photo = product_image(product["id"])
        name = esc(product["produs"])
        description = esc(product["compozitie"])
        grams = esc(product["gramaj_g"])
        price = esc(product["pret_restaurant_lei"])
        alt = f'Fotografie: {name}' if has_photo else ''
        links = order_links(product["id"])
        lines += [
            f'                  <article class="menu-product" data-product-id="{esc(product["id"])}">',
            f'                    <button class="menu-product-button" type="button" aria-label="Vezi detalii: {name}">',
            f'                      <img class="menu-product-image" src="{esc(image)}" alt="{alt}" width="112" height="112" loading="lazy" decoding="async" />',
            '                      <span class="menu-product-info">',
            f'                        <strong class="menu-product-name">{name}</strong>',
            f'                        <span class="menu-product-description">{description}</span>',
            f'                        <span class="menu-product-meta"><span>{grams} g</span><strong>{price} lei</strong></span>',
            '                      </span>',
            '                    </button>',
            *(['                    <div class="menu-product-order" role="group" aria-label="Comandă prin platformele de livrare">',
               *[f'                      {link}' for link in links],
               '                    </div>'] if links else []),
            '                  </article>',
        ]
    lines += ['                </div>', '              </section>']
lines += [
    '            </div>',
    '            <p class="menu-empty" id="menuEmpty" hidden>Nu am găsit produse pentru această căutare.</p>',
    '            <div class="menu-order-links" aria-label="Comandă prin platformele de livrare">',
    '              <span>Comandă prin:</span>',
    *[f'              {link}' for link in order_links('restaurant')],
    '            </div>',
    '          </div>',
    '        </section>',
    '',
    '        <dialog class="menu-dialog" id="menuDialog" aria-labelledby="menuDialogTitle">',
    '          <button class="menu-dialog-close" type="button" aria-label="Închide detaliile produsului">×</button>',
    '          <img class="menu-dialog-image" id="menuDialogImage" alt="" width="640" height="640" />',
    '          <div class="menu-dialog-body">',
    '            <p class="section-kicker">Din meniul Lumpi’s</p>',
    '            <h2 id="menuDialogTitle"></h2>',
    '            <p id="menuDialogDescription"></p>',
    '            <div class="menu-dialog-meta"><span id="menuDialogWeight"></span><strong id="menuDialogPrice"></strong></div>',
    '            <p class="menu-dialog-note">Preț în restaurant. Prețurile de pe platformele de livrare pot fi diferite.</p>',
    '            <div class="menu-product-order menu-dialog-order" id="menuDialogOrder" role="group" aria-label="Comandă prin platformele de livrare"></div>',
    '          </div>',
    '        </dialog>',
]

page = INDEX.read_text(encoding="utf-8")
start = page.index('        <section class="menu section" id="meniu"')
end = page.index('        <section class="gallery section" id="galerie">', start)
INDEX.write_text(page[:start] + "\n".join(lines) + "\n\n" + page[end:], encoding="utf-8")
print(f"Generated {len(products)} products in {len(categories)} categories")
