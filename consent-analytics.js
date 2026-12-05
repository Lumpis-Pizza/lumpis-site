(() => {
  'use strict';

  const measurementId = 'G-S2GP8TM1HS';
  const storageKey = 'lumpis-analytics-consent-v1';
  const allowedPlatforms = new Set(['glovo', 'wolt', 'bolt_food']);
  const deniedConsent = {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  };

  let choice = readChoice();
  let analyticsEnabled = false;
  let tagLoaded = false;
  let dialogOpener = null;

  function readChoice() {
    try {
      const stored = JSON.parse(window.localStorage.getItem(storageKey));
      return typeof stored?.analytics === 'boolean' ? stored.analytics : null;
    } catch {
      return null;
    }
  }

  function storeChoice(analytics) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({ analytics }));
    } catch {
      // Storage can be unavailable in private browsing; this visit still obeys the choice.
    }
  }

  function clearAnalyticsCookies() {
    const hostname = window.location.hostname;
    const domains = [null];
    const parts = hostname.split('.');

    // Cover host-only cookies and parent-domain cookies managed by this site.
    for (let index = 0; index < parts.length - 1; index += 1) {
      domains.push(parts.slice(index).join('.'));
    }

    document.cookie.split(';').forEach((cookie) => {
      const name = cookie.trim().split('=')[0];
      if (!/^_ga(?:_|$)/.test(name)) return;

      domains.forEach((domain) => {
        const domainAttribute = domain ? `; domain=${domain}` : '';
        document.cookie = `${name}=; Max-Age=0; path=/${domainAttribute}; SameSite=Lax`;
      });
    });
  }

  function startAnalytics() {
    if (tagLoaded || choice !== true) return;

    analyticsEnabled = true;
    tagLoaded = true;
    const pageLocation = `${window.location.origin}${window.location.pathname}`;

    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };

    // The Google tag is appended only after consent. Keep these commands in order.
    window.gtag('consent', 'default', deniedConsent);
    window.gtag('consent', 'update', { ...deniedConsent, analytics_storage: 'granted' });
    window.gtag('js', new Date());
    window.gtag('set', 'page_location', pageLocation);
    window.gtag('config', measurementId, {
      send_page_view: false,
      page_location: pageLocation,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    window.gtag('event', 'page_view', {
      page_location: pageLocation,
      page_title: document.title,
    });

    const tag = document.createElement('script');
    tag.async = true;
    tag.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
    document.head.appendChild(tag);
  }

  document.body.insertAdjacentHTML('beforeend', `
    <section class="consent-banner" id="consentBanner" aria-label="Preferințe pentru cookies" hidden>
      <div class="consent-banner-inner">
        <div class="consent-copy">
          <h2>Cookies pentru statistici</h2>
          <p>Cu acordul tău, folosim Google Analytics 4 pentru a înțelege vizitele și clicurile către comenzile externe sau telefon. Poți folosi site-ul și dacă refuzi; fără acord, Analytics rămâne oprit. <a href="cookies.html">Detalii despre cookies</a>.</p>
        </div>
        <div class="consent-actions">
          <button type="button" class="consent-action" id="consentAccept">Acceptă</button>
          <button type="button" class="consent-action" id="consentReject">Refuză</button>
          <button type="button" class="consent-action" id="consentPreferences">Preferințe</button>
        </div>
      </div>
    </section>
    <div class="consent-modal" id="consentModal" hidden>
      <div class="consent-modal-backdrop"></div>
      <div class="consent-dialog" role="dialog" aria-modal="true" aria-labelledby="consentDialogTitle" aria-describedby="consentDialogDescription">
        <button type="button" class="consent-close" id="consentClose" aria-label="Închide preferințele">×</button>
        <h2 id="consentDialogTitle">Preferințe cookies</h2>
        <p id="consentDialogDescription">Poți modifica alegerea oricând din subsolul paginii.</p>
        <div class="consent-category">
          <div><strong>Necesare</strong><small>Memorează alegerea ta în acest browser.</small></div>
          <span>Active</span>
        </div>
        <label class="consent-category" for="consentAnalytics">
          <span><strong>Statistici</strong><small>Google Analytics 4 pentru vizite și clicuri către comenzi sau telefon.</small></span>
          <input type="checkbox" id="consentAnalytics" />
        </label>
        <div class="consent-dialog-actions">
          <button type="button" class="consent-action" id="consentSave">Salvează preferințele</button>
        </div>
      </div>
    </div>
  `);

  const banner = document.getElementById('consentBanner');
  const modal = document.getElementById('consentModal');
  const analyticsCheckbox = document.getElementById('consentAnalytics');
  const preferencesButton = document.getElementById('consentPreferences');
  const siteShell = document.querySelector('.site-shell');
  const footerLinks = document.querySelector('.footer-links');
  let settingsButton = null;
  if (footerLinks) {
    settingsButton = document.createElement('button');
    settingsButton.type = 'button';
    settingsButton.className = 'footer-link consent-settings';
    settingsButton.textContent = 'Setări cookies';
    footerLinks.appendChild(settingsButton);
    settingsButton.addEventListener('click', openPreferences);
  }

  function openPreferences(event) {
    dialogOpener = event.currentTarget;
    analyticsCheckbox.checked = choice === true;
    modal.hidden = false;
    if (siteShell) siteShell.inert = true;
    banner.inert = true;
    document.body.classList.add('consent-modal-open');
    analyticsCheckbox.focus();
  }

  function closePreferences(focusTarget = dialogOpener) {
    modal.hidden = true;
    if (siteShell) siteShell.inert = false;
    banner.inert = false;
    document.body.classList.remove('consent-modal-open');
    focusTarget?.focus();
    dialogOpener = null;
  }

  function saveChoice(analytics) {
    const wasEnabled = analyticsEnabled;
    choice = analytics;
    storeChoice(analytics);
    banner.hidden = true;
    if (!modal.hidden) {
      closePreferences(dialogOpener === preferencesButton ? settingsButton : dialogOpener);
    }

    if (analytics) {
      startAnalytics();
    } else {
      analyticsEnabled = false;
      clearAnalyticsCookies();
      if (wasEnabled) {
        // A loaded Google tag cannot be unloaded safely from the current document.
        window.location.reload();
      }
    }
  }

  document.getElementById('consentAccept').addEventListener('click', () => saveChoice(true));
  document.getElementById('consentReject').addEventListener('click', () => saveChoice(false));
  preferencesButton.addEventListener('click', openPreferences);
  document.getElementById('consentClose').addEventListener('click', () => closePreferences());
  document.getElementById('consentSave').addEventListener('click', () => saveChoice(analyticsCheckbox.checked));

  window.addEventListener('storage', (event) => {
    if (event.key !== storageKey) return;

    const nextChoice = readChoice();
    if (nextChoice === choice) return;

    const wasEnabled = analyticsEnabled;
    choice = nextChoice;
    analyticsEnabled = false;
    if (wasEnabled && nextChoice !== true) {
      clearAnalyticsCookies();
      window.location.reload();
      return;
    }

    if (!modal.hidden) closePreferences(settingsButton);
    banner.hidden = nextChoice !== null;
    if (nextChoice === true) startAnalytics();
    if (nextChoice === false) clearAnalyticsCookies();
  });

  modal.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closePreferences();
      return;
    }
    if (event.key !== 'Tab') return;

    const focusable = [...modal.querySelectorAll('button, input, a[href]')];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  // Keep keyboard focus in the dialog on Safari versions without inert support.
  document.addEventListener('focusin', (event) => {
    if (!modal.hidden && !modal.contains(event.target)) {
      analyticsCheckbox.focus();
    }
  });

  document.addEventListener('click', (event) => {
    if (!analyticsEnabled) return;
    const link = event.target?.closest?.('a[href]');
    if (!link) return;

    const platform = link.dataset.orderPlatform;
    if (allowedPlatforms.has(platform)) {
      window.gtag('event', 'order_platform_click', { platform });
    } else if (link.getAttribute('href')?.toLowerCase().startsWith('tel:')) {
      window.gtag('event', 'phone_click');
    }
  });

  if (choice === true) {
    startAnalytics();
  } else if (choice === false) {
    clearAnalyticsCookies();
  } else {
    banner.hidden = false;
  }
})();
