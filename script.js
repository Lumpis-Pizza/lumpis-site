const body = document.body;
const header = document.querySelector('.header');
const navToggle = document.getElementById('navToggle');
const mainNav = document.getElementById('mainNav');
const navBackdrop = document.getElementById('navBackdrop');
const navLinks = document.querySelectorAll('.nav a[href^="#"]');
const samePageHashLinks = document.querySelectorAll('a[href^="#"]');
const yearEl = document.getElementById('year');
const filterButtons = document.querySelectorAll('.filter-btn');
const menuCategories = document.querySelectorAll('.menu-category');
const menuProducts = document.querySelectorAll('.menu-product');
const menuSearch = document.getElementById('menuSearch');
const menuResults = document.getElementById('menuResults');
const menuEmpty = document.getElementById('menuEmpty');
const menuDialog = document.getElementById('menuDialog');
const revealTargets = document.querySelectorAll('.reveal');
const lightboxTriggers = document.querySelectorAll('[data-lightbox]');
const lightbox = document.getElementById('imageLightbox');
const lightboxImage = lightbox?.querySelector('.lightbox-image');
const lightboxCloseTargets = lightbox?.querySelectorAll('[data-lightbox-close]');
const backToTopButton = document.getElementById('backToTop');
let lastLightboxTrigger = null;

if (yearEl) {
  yearEl.textContent = new Date().getFullYear();
}

const closeNav = () => {
  if (!mainNav || !navToggle || !navBackdrop) {
    return;
  }

  mainNav.classList.remove('open');
  navBackdrop.classList.remove('open');
  mainNav.setAttribute('aria-hidden', 'true');
  navToggle.setAttribute('aria-expanded', 'false');
  body.classList.remove('nav-open');
};

if (header) {
  const syncHeaderState = () => {
    header.classList.toggle('scrolled', window.scrollY > 12);
  };

  syncHeaderState();
  window.addEventListener('scroll', syncHeaderState, { passive: true });
}

if (backToTopButton) {
  const syncBackToTopButton = () => {
    const isVisible = window.scrollY > 240;
    backToTopButton.classList.toggle('is-visible', isVisible);
    backToTopButton.setAttribute('aria-hidden', String(!isVisible));
    backToTopButton.tabIndex = isVisible ? 0 : -1;
  };

  syncBackToTopButton();
  window.addEventListener('scroll', syncBackToTopButton, { passive: true });

  backToTopButton.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.history.replaceState(null, '', '#top');
  });
}

if (navToggle && mainNav && navBackdrop) {
  navToggle.addEventListener('click', () => {
    const isOpen = mainNav.classList.toggle('open');
    navBackdrop.classList.toggle('open', isOpen);
    navToggle.setAttribute('aria-expanded', String(isOpen));
    mainNav.setAttribute('aria-hidden', String(!isOpen));
    body.classList.toggle('nav-open', isOpen);
  });

  navBackdrop.addEventListener('click', closeNav);
}

navLinks.forEach((link) => {
  link.addEventListener('click', () => {
    closeNav();
  });
});

samePageHashLinks.forEach((link) => {
  link.addEventListener('click', (event) => {
    const targetId = link.getAttribute('href');

    if (!targetId || targetId === '#') {
      return;
    }

    const target = document.querySelector(targetId);

    if (!target) {
      return;
    }

    event.preventDefault();
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.history.replaceState(null, '', targetId);
  });
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeNav();

    if (lightbox?.classList.contains('is-open')) {
      closeLightbox();
    }
  }
});

window.addEventListener('resize', () => {
  if (window.innerWidth >= 980) {
    closeNav();
  }
});

const openLightbox = (trigger) => {
  if (!lightbox || !lightboxImage || !trigger) {
    return;
  }

  const source = trigger.currentSrc || trigger.src;

  if (!source) {
    return;
  }

  lastLightboxTrigger = trigger;
  lightboxImage.src = source;
  lightboxImage.alt = trigger.alt || '';
  lightbox.classList.add('is-open');
  lightbox.setAttribute('aria-hidden', 'false');
  body.classList.add('lightbox-open');
  lightbox.querySelector('.lightbox-close')?.focus();
};

function closeLightbox() {
  if (!lightbox || !lightboxImage) {
    return;
  }

  lightbox.classList.remove('is-open');
  lightbox.setAttribute('aria-hidden', 'true');
  body.classList.remove('lightbox-open');
  lightboxImage.src = '';
  lightboxImage.alt = '';
  lastLightboxTrigger?.focus();
  lastLightboxTrigger = null;
}

lightboxTriggers.forEach((trigger) => {
  trigger.addEventListener('click', () => {
    openLightbox(trigger);
  });

  trigger.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openLightbox(trigger);
    }
  });
});

lightboxCloseTargets?.forEach((closeTarget) => {
  closeTarget.addEventListener('click', closeLightbox);
});

const normalizeMenuText = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('ro');
let activeMenuCategory = 'all';

const updateMenu = () => {
  const query = normalizeMenuText(menuSearch?.value.trim() || '');
  let visibleCount = 0;

  menuCategories.forEach((category) => {
    const categoryMatches = activeMenuCategory === 'all' || category.dataset.category === activeMenuCategory;
    let categoryCount = 0;

    category.querySelectorAll('.menu-product').forEach((product) => {
      const name = product.querySelector('.menu-product-name')?.textContent || '';
      const matches = categoryMatches && normalizeMenuText(name).includes(query);
      product.hidden = !matches;
      if (matches) categoryCount += 1;
    });

    category.hidden = categoryCount === 0;
    visibleCount += categoryCount;
  });

  if (menuResults) menuResults.textContent = `${visibleCount} ${visibleCount === 1 ? 'produs' : 'produse'}`;
  if (menuEmpty) menuEmpty.hidden = visibleCount !== 0;
};

filterButtons.forEach((button) => {
  button.addEventListener('click', () => {
    activeMenuCategory = button.dataset.filter;
    filterButtons.forEach((item) => {
      const active = item === button;
      item.classList.toggle('active', active);
      item.setAttribute('aria-pressed', String(active));
    });
    updateMenu();
  });
});

menuSearch?.addEventListener('input', updateMenu);
updateMenu();

menuProducts.forEach((product) => {
  product.querySelector('.menu-product-button')?.addEventListener('click', () => {
    if (!menuDialog) return;
    const sourceImage = product.querySelector('.menu-product-image');
    const dialogImage = document.getElementById('menuDialogImage');
    dialogImage.src = sourceImage.src;
    dialogImage.alt = sourceImage.alt;
    document.getElementById('menuDialogTitle').textContent = product.querySelector('.menu-product-name').textContent;
    document.getElementById('menuDialogDescription').textContent = product.querySelector('.menu-product-description').textContent;
    document.getElementById('menuDialogWeight').textContent = product.querySelector('.menu-product-meta span').textContent;
    document.getElementById('menuDialogPrice').textContent = product.querySelector('.menu-product-meta strong').textContent;
    document.getElementById('menuDialogOrder').replaceChildren(
      ...Array.from(product.querySelectorAll('.menu-product-order a'), (link) => link.cloneNode(true))
    );
    menuDialog.showModal();
  });
});

menuDialog?.querySelector('.menu-dialog-close')?.addEventListener('click', () => menuDialog.close());
menuDialog?.addEventListener('click', (event) => {
  if (event.target === menuDialog) menuDialog.close();
});

if ('IntersectionObserver' in window) {
  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) {
          return;
        }

        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      });
    },
    {
      threshold: 0.16,
      rootMargin: '0px 0px -8% 0px',
    }
  );

  revealTargets.forEach((target) => {
    revealObserver.observe(target);
  });
} else {
  revealTargets.forEach((target) => {
    target.classList.add('visible');
  });
}
