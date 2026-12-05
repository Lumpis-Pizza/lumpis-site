const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'consent-analytics.js'), 'utf8');

function createPage(storage = new Map(), pathname = '/index.html') {
  const listeners = new Map();
  const cookies = new Map();
  const scripts = [];
  const networkRequests = [];
  let reloads = 0;
  let document;

  function element(id = '') {
    const callbacks = new Map();
    const classes = new Set();
    return {
      id,
      hidden: id === 'consentBanner' || id === 'consentModal',
      dataset: {},
      checked: false,
      children: [],
      classList: {
        add: (name) => classes.add(name),
        remove: (name) => classes.delete(name),
        contains: (name) => classes.has(name),
      },
      addEventListener(type, callback) { callbacks.set(type, callback); },
      appendChild(child) { this.children.push(child); },
      insertAdjacentHTML() {},
      focus() { document.activeElement = this; },
      trigger(type, properties = {}) {
        const event = { currentTarget: this, target: this, preventDefault() {}, ...properties };
        callbacks.get(type)?.(event);
      },
      querySelectorAll() { return [elements.consentClose, elements.consentAnalytics, elements.consentSave]; },
      contains(target) { return this === target || (this.id === 'consentModal' && Object.values(elements).includes(target)); },
    };
  }

  const ids = ['consentBanner', 'consentModal', 'consentAnalytics', 'consentAccept',
    'consentReject', 'consentPreferences', 'consentClose', 'consentSave'];
  const elements = Object.fromEntries(ids.map((id) => [id, element(id)]));
  const footer = element('footer');
  const siteShell = element('site-shell');
  const body = element('body');
  document = {
    title: 'Lumpi’s Pizza',
    body,
    head: { appendChild: (tag) => { scripts.push(tag); if (tag.src) networkRequests.push(tag.src); } },
    activeElement: null,
    getElementById: (id) => elements[id],
    querySelector: (selector) => selector === '.footer-links' ? footer : selector === '.site-shell' ? siteShell : null,
    createElement: () => element(),
    addEventListener: (type, callback) => listeners.set(type, callback),
    get cookie() { return [...cookies].map(([key, value]) => `${key}=${value}`).join('; '); },
    set cookie(value) {
      const [pair] = value.split(';');
      const [key, cookieValue] = pair.split('=');
      if (value.includes('Max-Age=0')) cookies.delete(key);
      else cookies.set(key, cookieValue);
    },
  };
  const location = {
    origin: 'https://lumpispizza.com',
    hostname: 'lumpispizza.com',
    pathname,
    search: '?email=private@example.com',
    hash: '#contact',
    reload() { reloads += 1; },
  };
  const window = {
    location,
    addEventListener: (type, callback) => listeners.set(`window:${type}`, callback),
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
  };

  vm.runInNewContext(source, { window, document, Date, Set, JSON });
  const commands = () => (window.dataLayer || []).map((args) => Array.from(args));
  return {
    window, document, elements, footer, siteShell, scripts, networkRequests, cookies, storage, commands,
    get reloads() { return reloads; },
    storageChanged(key = 'lumpis-analytics-consent-v1') {
      listeners.get('window:storage')?.({ key });
    },
    clickLink(link) {
      let prevented = false;
      listeners.get('click')?.({ target: { closest: () => link }, preventDefault() { prevented = true; } });
      return prevented;
    },
    focusOutside(target = footer) {
      listeners.get('focusin')?.({ target });
    },
  };
}

function eventCommands(page, name) {
  return page.commands().filter((command) => command[0] === 'event' && command[1] === name);
}

test('fără acord și după refuz nu se încarcă eticheta sau evenimente', () => {
  const storage = new Map();
  const first = createPage(storage);
  assert.equal(first.elements.consentBanner.hidden, false);
  assert.equal(first.scripts.length, 0);
  assert.equal(first.networkRequests.length, 0);
  assert.equal(first.clickLink({ dataset: { orderPlatform: 'wolt' } }), false);
  assert.equal(first.commands().length, 0);

  first.elements.consentReject.trigger('click');
  assert.equal(first.elements.consentBanner.hidden, true);
  assert.equal(first.scripts.length, 0);
  assert.equal(first.networkRequests.length, 0);
  assert.equal(first.commands().length, 0);
  assert.equal(first.clickLink({ dataset: { orderPlatform: 'wolt' } }), false);

  const second = createPage(storage, '/cookies.html');
  assert.equal(second.elements.consentBanner.hidden, true);
  assert.equal(second.scripts.length, 0);
  assert.equal(second.networkRequests.length, 0);
  assert.equal(second.commands().length, 0);
});

test('acceptarea și reîncărcarea produc câte un singur page_view pe pagină reală', () => {
  const storage = new Map();
  const first = createPage(storage);
  first.elements.consentAccept.trigger('click');
  first.elements.consentAccept.trigger('click');

  assert.equal(first.scripts.length, 1);
  assert.equal(first.networkRequests.length, 1);
  assert.match(first.scripts[0].src, /gtag\/js\?id=G-S2GP8TM1HS$/);
  assert.equal(eventCommands(first, 'page_view').length, 1);
  assert.equal(eventCommands(first, 'page_view')[0][2].page_location, 'https://lumpispizza.com/index.html');
  assert.equal(first.commands().find((command) => command[0] === 'config')[2].send_page_view, false);

  const defaultConsent = first.commands().find((command) => command[0] === 'consent' && command[1] === 'default')[2];
  const updateConsent = first.commands().find((command) => command[0] === 'consent' && command[1] === 'update')[2];
  assert.equal(defaultConsent.analytics_storage, 'denied');
  assert.equal(updateConsent.analytics_storage, 'granted');
  for (const key of ['ad_storage', 'ad_user_data', 'ad_personalization']) {
    assert.equal(defaultConsent[key], 'denied');
    assert.equal(updateConsent[key], 'denied');
  }

  const next = createPage(storage, '/confidentialitate.html');
  assert.equal(next.scripts.length, 1);
  assert.equal(eventCommands(next, 'page_view').length, 1);
  assert.equal(eventCommands(next, 'page_view')[0][2].page_location, 'https://lumpispizza.com/confidentialitate.html');
  assert.equal(eventCommands(next, 'page_view')[0][2].page_location.includes('#'), false);
});

test('clicurile eligibile sunt trimise o singură dată, fără URL sau telefon', () => {
  const page = createPage();
  page.elements.consentAccept.trigger('click');
  for (const platform of ['glovo', 'wolt', 'bolt_food']) {
    page.clickLink({ dataset: { orderPlatform: platform } });
  }
  page.clickLink({ dataset: {}, getAttribute: () => 'tel:+40742376651' });
  page.clickLink({ dataset: {}, getAttribute: () => 'https://example.com' });

  const orders = eventCommands(page, 'order_platform_click');
  assert.deepEqual(Array.from(orders, (command) => command[2].platform), ['glovo', 'wolt', 'bolt_food']);
  assert.deepEqual(Array.from(orders, (command) => Object.keys(command[2])), [['platform'], ['platform'], ['platform']]);
  assert.equal(eventCommands(page, 'phone_click').length, 1);
  assert.equal(eventCommands(page, 'phone_click')[0].length, 2);
});

test('preferințele permit acceptare ulterioară și retragerea oprește clicurile', () => {
  const page = createPage();
  page.elements.consentPreferences.trigger('click');
  assert.equal(page.elements.consentModal.hidden, false);
  assert.equal(page.siteShell.inert, true);
  assert.equal(page.elements.consentAnalytics.checked, false);
  assert.equal(page.document.activeElement, page.elements.consentAnalytics);
  page.elements.consentAnalytics.checked = true;
  page.elements.consentSave.trigger('click');
  assert.equal(page.scripts.length, 1);
  assert.equal(page.elements.consentModal.hidden, true);
  assert.equal(page.siteShell.inert, false);
  assert.equal(page.document.activeElement, page.footer.children[0]);

  page.cookies.set('_ga', 'abc');
  page.cookies.set('_ga_S2GP8TM1HS', 'def');
  page.footer.children[0].trigger('click');
  assert.equal(page.elements.consentAnalytics.checked, true);
  page.elements.consentAnalytics.checked = false;
  page.elements.consentSave.trigger('click');
  assert.equal(page.reloads, 1);
  assert.equal(page.cookies.size, 0);
  page.clickLink({ dataset: { orderPlatform: 'glovo' } });
  assert.equal(eventCommands(page, 'order_platform_click').length, 0);

  const afterReload = createPage(page.storage);
  assert.equal(afterReload.scripts.length, 0);
  assert.equal(afterReload.elements.consentBanner.hidden, true);
});

test('închiderea preferințelor fără salvare păstrează Analytics oprit', () => {
  const page = createPage();
  page.elements.consentPreferences.trigger('click');
  page.elements.consentClose.trigger('click');
  assert.equal(page.elements.consentModal.hidden, true);
  assert.equal(page.elements.consentBanner.hidden, false);
  assert.equal(page.document.activeElement, page.elements.consentPreferences);
  assert.equal(page.scripts.length, 0);
});

test('dialogul păstrează focusul la Tab și se închide cu Escape', () => {
  const page = createPage();
  page.elements.consentPreferences.trigger('click');
  page.elements.consentSave.focus();
  page.elements.consentModal.trigger('keydown', { key: 'Tab', shiftKey: false });
  assert.equal(page.document.activeElement, page.elements.consentClose);
  page.elements.consentModal.trigger('keydown', { key: 'Tab', shiftKey: true });
  assert.equal(page.document.activeElement, page.elements.consentSave);
  page.elements.consentModal.trigger('keydown', { key: 'Escape' });
  assert.equal(page.elements.consentModal.hidden, true);
  assert.equal(page.document.activeElement, page.elements.consentPreferences);
});

test('focusul care ajunge în afara dialogului revine în preferințe', () => {
  const page = createPage();
  page.elements.consentPreferences.trigger('click');
  page.focusOutside();
  assert.equal(page.document.activeElement, page.elements.consentAnalytics);
  page.elements.consentSave.focus();
  page.focusOutside(page.elements.consentSave);
  assert.equal(page.document.activeElement, page.elements.consentSave);
});

test('retragerea în altă filă oprește măsurarea și reîncarcă pagina', () => {
  const storage = new Map();
  const first = createPage(storage);
  const second = createPage(storage);
  first.elements.consentAccept.trigger('click');
  first.cookies.set('_ga', 'abc');
  second.storageChanged();
  assert.equal(second.scripts.length, 1);
  second.elements.consentReject.trigger('click');
  first.storageChanged();
  assert.equal(first.reloads, 1);
  assert.equal(first.cookies.size, 0);
  first.clickLink({ dataset: { orderPlatform: 'glovo' } });
  assert.equal(eventCommands(first, 'order_platform_click').length, 0);
  const afterReload = createPage(storage);
  assert.equal(afterReload.scripts.length, 0);
});

test('acceptarea în altă filă pornește măsurarea o singură dată', () => {
  const storage = new Map();
  const first = createPage(storage);
  const second = createPage(storage);
  first.elements.consentAccept.trigger('click');
  second.storageChanged();
  second.storageChanged();
  assert.equal(second.scripts.length, 1);
  assert.equal(eventCommands(second, 'page_view').length, 1);
});

test('după refuz, controlul permanent permite acceptarea', () => {
  const page = createPage();
  page.elements.consentReject.trigger('click');
  page.footer.children[0].trigger('click');
  assert.equal(page.elements.consentAnalytics.checked, false);
  page.elements.consentAnalytics.checked = true;
  page.elements.consentSave.trigger('click');
  assert.equal(page.scripts.length, 1);
  assert.equal(eventCommands(page, 'page_view').length, 1);
});

test('toate paginile includ modulul, iar linkurile actuale sunt marcate', () => {
  for (const file of ['index.html', 'cookies.html', 'confidentialitate.html', 'termeni.html', 'companie.html']) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    assert.match(html, /consent-analytics\.js\?v=20261205/);
    assert.doesNotMatch(html, /googletagmanager\.com\/gtag\/js/);
  }
  const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(home, /data-order-platform="glovo"/);
  assert.match(home, /data-order-platform="wolt"/);
});

test('politicile și bannerul descriu GA4 și nu repetă afirmația veche', () => {
  const cookies = fs.readFileSync(path.join(root, 'cookies.html'), 'utf8');
  const privacy = fs.readFileSync(path.join(root, 'confidentialitate.html'), 'utf8');
  for (const policy of [cookies, privacy]) {
    assert.match(policy, /Google Analytics 4/);
    assert.match(policy, /G-S2GP8TM1HS/);
    assert.doesNotMatch(policy, /site-ul nu include scripturi proprii de tracking/i);
  }
  assert.match(source, /Poți folosi site-ul și dacă refuzi/);
  assert.match(cookies, /poți folosi în continuare site-ul, fără Analytics/);
  assert.match(privacy, /Poți refuza fără să pierzi accesul la site/);
});

test('paginile publice afișează CUI fără cod TVA neverificat și păstrează telefonul pentru comenzi', () => {
  const pages = ['index.html', 'companie.html', 'termeni.html', 'confidentialitate.html', 'cookies.html']
    .map((file) => fs.readFileSync(path.join(root, file), 'utf8'));
  for (const html of pages) {
    assert.doesNotMatch(html, /R048834167|RO48834167|Cod TVA|înregistrat(?:ă)? în scopuri de TVA/i);
    assert.match(html, /tel:\+40742376651/);
    assert.match(html, /Operator: LJR SPARE PARTS S\.R\.L\. · CUI 48834167/);
  }
  assert.match(pages[1], /CUI:<\/strong> 48834167/);
  assert.match(pages[1], /LJR SPARE PARTS S\.R\.L\./);
  assert.match(pages[0], /"telephone": "\+40742376651"/);
  assert.match(pages[0], /"legalName": "LJR SPARE PARTS S\.R\.L\."/);
  assert.match(pages[0], /"propertyID": "CUI", "value": "48834167"/);
});

test('toate fonturile folosite sunt locale și există cu licențele lor', () => {
  for (const file of ['index.html', 'companie.html', 'termeni.html', 'confidentialitate.html', 'cookies.html']) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    assert.doesNotMatch(html, /fonts\.(?:googleapis|gstatic)\.com/);
  }
  const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
  for (const file of ['bebas-neue-latin.woff2', 'bebas-neue-latin-ext.woff2', 'manrope-latin.woff2', 'manrope-latin-ext.woff2']) {
    assert.match(css, new RegExp(file.replace('.', '\\.')));
    assert.ok(fs.statSync(path.join(root, 'assets/fonts', file)).size > 1000);
  }
  for (const file of ['OFL-Bebas-Neue.txt', 'OFL-Manrope.txt']) {
    assert.match(fs.readFileSync(path.join(root, 'assets/fonts', file), 'utf8'), /SIL OPEN FONT LICENSE/i);
  }
});
