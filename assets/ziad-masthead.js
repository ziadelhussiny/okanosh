/*
 * Okanosh — Concept D2 "The Masthead, refined".
 * Full-screen index takeover, numbered navigation and compact sticky bar.
 * Progressive enhancement: every link remains a real link without JavaScript.
 */
class ZiadMasthead extends HTMLElement {
  connectedCallback() {
    if (this.abort) this.cleanup();

    this.abort = new AbortController();
    const { signal } = this.abort;

    this.overlay = this.querySelector('[data-zm-overlay]');
    this.header = this.querySelector('.zm-header');
    this.compact = this.querySelector('[data-zm-compact]');
    this.indexList = this.querySelector('[data-zm-index-list]');
    this.picksCount = this.querySelector('[data-zm-picks-count]');
    this.spineLabel = this.querySelector('[data-zm-spine]');
    this.searchModal = this.querySelector('details-modal.header__search') || this.querySelector('details-modal');

    this.tabs = [...this.querySelectorAll('[data-zm-tab]')];
    this.panels = [...this.querySelectorAll('[data-zm-panel]')];
    this.slides = [...this.querySelectorAll('[data-zm-slide]')];
    this.items = [...this.querySelectorAll('[data-zm-item]')];
    this.rows = [...this.querySelectorAll('[data-zm-row]')];
    this.pickGroups = [...this.querySelectorAll('[data-zm-picks]')];

    this.isOpen = false;
    this.activeTab = 'pieces';
    this.keys = this.rows.map((row) => row.dataset.zmKey).filter(Boolean);
    this.pinnedKey = this.keys[0] || null;
    this.shownKey = null;
    this.hoverKey = null;
    this.hoverTimer = null;
    this.lastTrigger = null;
    this.compactWanted = false;
    this.inertStates = [];
    this.intersectionObserver = null;

    // Initial preview state (also keeps no-JS markup sensible).
    this.showCategory(this.pinnedKey, false);
    this.setTab('pieces', false);

    if (this.overlay) {
      this.overlay.classList.remove('is-open');
      this.overlay.setAttribute('aria-hidden', 'true');
      this.overlay.inert = true;
    }

    if (this.compact) {
      this.compact.classList.remove('is-stuck');
      this.compact.setAttribute('aria-hidden', 'true');
      this.compact.inert = true;
    }

    this.addEventListener('click', (event) => this.onClick(event), { signal });
    this.overlay?.addEventListener('pointermove', (event) => this.onPointerMove(event), { signal });
    this.overlay?.addEventListener('pointerleave', () => this.clearHoverIntent(true), { signal });
    this.indexList?.addEventListener('pointerleave', () => this.clearHoverIntent(true), { signal });
    this.overlay?.addEventListener('pointercancel', () => this.clearHoverIntent(true), { signal });
    document.addEventListener('keydown', (event) => this.onKeydown(event), { signal });

    this.initCompactObserver();
  }

  disconnectedCallback() {
    this.cleanup();
  }

  cleanup() {
    if (this.hoverTimer) {
      clearTimeout(this.hoverTimer);
      this.hoverTimer = null;
    }
    if (this.isOpen) {
      this.isOpen = false;
      document.body.classList.remove('zm-index-open');
      this.setBackgroundInert(false);
    }
    if (this.intersectionObserver) {
      this.intersectionObserver.disconnect();
      this.intersectionObserver = null;
    }
    if (this.abort) {
      this.abort.abort();
      this.abort = null;
    }
  }

  /* ---------- click delegation ---------- */

  onClick(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const openTrigger = target.closest('[data-zm-open]');
    if (openTrigger && this.contains(openTrigger) && !openTrigger.closest('[data-zm-overlay]')) {
      event.preventDefault();
      this.openOverlay(openTrigger.dataset.zmOpen, openTrigger);
      return;
    }

    if (!this.overlay) return;

    const closeTrigger = target.closest('[data-zm-close]');
    if (closeTrigger && this.overlay.contains(closeTrigger)) {
      event.preventDefault();
      this.closeOverlay();
      return;
    }

    const tab = target.closest('[data-zm-tab]');
    if (tab && this.overlay.contains(tab)) {
      event.preventDefault();
      this.setTab(tab.dataset.zmTab, true);
      return;
    }

    const tabLink = target.closest('[data-zm-tab-link]');
    if (tabLink && this.overlay.contains(tabLink)) {
      event.preventDefault();
      this.setTab(tabLink.dataset.zmTabLink, true);
      const activeTab = this.tabs.find((item) => item.dataset.zmTab === this.activeTab);
      activeTab?.focus({ preventScroll: true });
      return;
    }

    const card = target.closest('[data-zm-coll]');
    if (card && this.overlay.contains(card)) {
      event.preventDefault();
      const key = card.dataset.zmKey;
      this.setTab('pieces', true);
      if (key && this.keys.includes(key)) {
        this.pinnedKey = key;
        this.clearHoverIntent(false);
        this.showCategory(key, true);
        if (event.detail === 0) this.focusRow(key);
      }
      return;
    }

    const row = target.closest('[data-zm-row]');
    if (row && this.overlay.contains(row)) {
      event.preventDefault();
      const key = row.dataset.zmKey;
      if (key && this.keys.includes(key)) {
        this.pinnedKey = key;
        this.clearHoverIntent(false);
        this.showCategory(key, true);
      }
      return;
    }

    const searchTrigger = target.closest('[data-zm-search-trigger]');
    if (searchTrigger && this.contains(searchTrigger)) {
      event.preventDefault();
      this.openSearch();
      return;
    }

    const cartTrigger = target.closest('[data-zm-cart-trigger]');
    if (cartTrigger && this.contains(cartTrigger)) {
      const drawer = document.querySelector('cart-drawer');
      const mainCart = document.getElementById('cart-icon-bubble');
      if (drawer && mainCart && mainCart !== cartTrigger && typeof mainCart.click === 'function') {
        event.preventDefault();
        if (this.isOpen) this.closeOverlay(false);
        requestAnimationFrame(() => mainCart.click());
      }
      return;
    }

    if (target === this.overlay) this.closeOverlay();
  }

  /* ---------- hover intent: 90ms before swapping preview ---------- */

  onPointerMove(event) {
    if (!this.isOpen || this.activeTab !== 'pieces') return;
    if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;

    const target = event.target instanceof Element ? event.target : null;
    const row = target?.closest('[data-zm-row]');
    if (!row || !this.overlay?.contains(row)) {
      this.clearHoverIntent(false);
      return;
    }

    const key = row.dataset.zmKey;
    if (!key || !this.keys.includes(key) || this.hoverKey === key) return;

    this.hoverKey = key;
    if (this.hoverTimer) clearTimeout(this.hoverTimer);
    if (key === this.shownKey) return;

    this.hoverTimer = setTimeout(() => {
      this.hoverTimer = null;
      if (!this.isOpen || this.activeTab !== 'pieces' || this.hoverKey !== key) return;
      this.showCategory(key, true);
    }, 90);
  }

  clearHoverIntent(resetToPinned = false) {
    if (this.hoverTimer) {
      clearTimeout(this.hoverTimer);
      this.hoverTimer = null;
    }
    this.hoverKey = null;
    if (
      resetToPinned &&
      this.isOpen &&
      this.activeTab === 'pieces' &&
      this.pinnedKey &&
      this.shownKey !== this.pinnedKey
    ) {
      this.showCategory(this.pinnedKey, true);
    }
  }

  /* ---------- tabs, rows & preview ---------- */

  setTab(name, animate = true) {
    if (!this.tabs.some((tab) => tab.dataset.zmTab === name)) return;
    this.activeTab = name;
    this.clearHoverIntent(false);

    this.tabs.forEach((tab) => {
      const on = tab.dataset.zmTab === name;
      tab.classList.toggle('is-on', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
    });

    this.panels.forEach((panel) => {
      const on = panel.dataset.zmPanel === name;
      panel.classList.toggle('is-on', on);
      panel.hidden = !on;
    });

    if (this.spineLabel && this.overlay) {
      const datasetKey = {
        pieces: 'zmSpinePieces',
        collections: 'zmSpineCollections',
        lookbook: 'zmSpineLookbook',
      }[name];
      const label = datasetKey ? this.overlay.dataset[datasetKey] : '';
      if (label) this.spineLabel.textContent = label;
    }

    if (name === 'pieces' && this.pinnedKey) {
      this.showCategory(this.pinnedKey, animate);
    }
  }

  showCategory(key) {
    if (!key || !this.keys.includes(key)) return;
    this.shownKey = key;

    let countLabel = '';
    this.items.forEach((item) => {
      const on = item.dataset.zmKey === key;
      item.classList.toggle('is-on', on);
      const row = item.querySelector('[data-zm-row]');
      if (!row) return;
      row.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (on && row.dataset.zmPicksCount) countLabel = row.dataset.zmPicksCount;
    });

    this.slides.forEach((slide) => {
      const on = slide.dataset.zmSlide === key;
      slide.classList.toggle('is-on', on);
      slide.inert = !on;
      slide.setAttribute('aria-hidden', on ? 'false' : 'true');
    });

    this.pickGroups.forEach((group) => {
      const on = group.dataset.zmPicks === key;
      group.classList.toggle('is-on', on);
      group.hidden = !on;
      group.inert = !on;
      group.setAttribute('aria-hidden', on ? 'false' : 'true');
    });

    if (this.picksCount) this.picksCount.textContent = countLabel || '';
  }

  focusRow(key) {
    const row = this.rows.find((item) => item.dataset.zmKey === key);
    row?.focus({ preventScroll: true });
  }

  cycleCategory(step, target) {
    if (!this.keys.length) return;
    let current = this.pinnedKey;

    if (target instanceof Element) {
      const focusedRow = target.closest('[data-zm-row]');
      if (focusedRow && this.keys.includes(focusedRow.dataset.zmKey)) {
        current = focusedRow.dataset.zmKey;
      }
    }

    let index = this.keys.indexOf(current);
    if (index < 0) index = 0;
    const nextIndex = (index + step + this.keys.length) % this.keys.length;
    const nextKey = this.keys[nextIndex];

    this.pinnedKey = nextKey;
    this.clearHoverIntent(false);
    this.showCategory(nextKey, true);

    const active = document.activeElement;
    if (active instanceof Element && active.closest('[data-zm-row]')) {
      this.focusRow(nextKey);
    }
  }

  /* ---------- open / close ---------- */

  openOverlay(tab = 'pieces', trigger = null) {
    if (!this.overlay) return;
    if (this.isOpen) {
      if (this.tabs.some((item) => item.dataset.zmTab === tab)) this.setTab(tab, true);
      return;
    }

    this.closeSearchModal();
    this.lastTrigger = trigger || (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    this.clearHoverIntent(false);

    if (!this.tabs.some((item) => item.dataset.zmTab === tab)) tab = 'pieces';

    this.setBackgroundInert(true);
    this.isOpen = true;
    this.overlay.scrollTop = 0;
    this.overlay.inert = false;
    this.overlay.removeAttribute('inert');
    this.overlay.setAttribute('aria-hidden', 'false');
    this.overlay.classList.add('is-open');
    document.body.classList.add('zm-index-open');

    if (this.compact) {
      this.compact.classList.remove('is-stuck');
      this.compact.setAttribute('aria-hidden', 'true');
      this.compact.inert = true;
    }

    this.setTab(tab, true);
    if (this.pinnedKey) this.showCategory(this.pinnedKey, true);

    const closeButton = this.overlay.querySelector('[data-zm-close]');
    requestAnimationFrame(() => closeButton?.focus({ preventScroll: true }));
  }

  closeOverlay(restoreFocus = true) {
    if (!this.isOpen || !this.overlay) return;

    this.isOpen = false;
    this.clearHoverIntent(false);
    this.overlay.classList.remove('is-open');
    this.overlay.setAttribute('aria-hidden', 'true');
    this.overlay.inert = true;
    document.body.classList.remove('zm-index-open');
    this.setBackgroundInert(false);
    this.applyCompactState();

    const trigger = this.lastTrigger;
    this.lastTrigger = null;
    if (restoreFocus && trigger && trigger.isConnected && typeof trigger.focus === 'function') {
      trigger.focus({ preventScroll: true });
    }
  }

  setBackgroundInert(inert) {
    if (inert) {
      if (this.inertStates.length) return;
      const candidates = new Set();
      if (this.header) candidates.add(this.header);
      if (this.compact) candidates.add(this.compact);

      document
        .querySelectorAll('.announcement-bar-section, main, .shopify-section-group-footer-group, footer')
        .forEach((element) => {
          if (element && !this.contains(element)) candidates.add(element);
        });

      candidates.forEach((element) => {
        this.inertStates.push([element, element.inert]);
        element.inert = true;
      });
      return;
    }

    this.inertStates.forEach(([element, wasInert]) => {
      if (element?.isConnected) element.inert = Boolean(wasInert);
    });
    this.inertStates = [];
  }

  /* ---------- search & keyboard ---------- */

  openSearch() {
    const modal = this.searchModal;
    if (!modal) return;
    const summary = modal.querySelector('summary');
    if (!summary) return;

    if (this.isOpen) this.closeOverlay(false);

    if (typeof modal.isOpen === 'function' && modal.isOpen()) {
      modal.querySelector('input[type="search"]')?.focus({ preventScroll: true });
      return;
    }

    const details = modal.querySelector('details');
    if (details?.hasAttribute('open')) {
      if (typeof modal.close === 'function') modal.close(false);
      else details.removeAttribute('open');
    }

    summary.click();
    requestAnimationFrame(() => {
      modal.querySelector('input[type="search"]')?.focus({ preventScroll: true });
    });
  }

  closeSearchModal() {
    const modal = this.searchModal;
    if (!modal) return;

    if (typeof modal.isOpen === 'function' && modal.isOpen()) {
      if (typeof modal.close === 'function') modal.close(false);
      else modal.querySelector('details')?.removeAttribute('open');
      return;
    }

    const details = modal.querySelector('details');
    if (details?.hasAttribute('open')) {
      const closeButton = modal.querySelector('button[type="button"]');
      if (closeButton) closeButton.click();
      else details.removeAttribute('open');
    }
  }

  isTypingTarget(event) {
    if (!event) return false;
    const path = typeof event.composedPath === 'function' ? event.composedPath() : [event.target];
    return path.some((node) => {
      if (!(node instanceof Element)) return false;
      if (node.matches('input, textarea, select')) return true;
      return node.isContentEditable || node.getAttribute('contenteditable') === 'true' || node.getAttribute('contenteditable') === '';
    });
  }

  hasOpenDialog(event) {
    if (this.searchModal?.querySelector('details[open]')) return true;
    if (document.querySelector('dialog[open], cart-drawer.active')) return true;
    const target = event?.target;
    if (target instanceof Element && target.closest('shopify-account')) return true;
    return false;
  }

  onKeydown(event) {
    if (this.isOpen) {
      if (event.key === 'Escape') {
        event.preventDefault();
        this.closeOverlay();
        return;
      }

      if (event.key === 'Tab') {
        this.trapFocus(event);
        return;
      }

      const target = event.target instanceof Element ? event.target : null;
      const tab = target?.closest('[data-zm-tab]');
      if (tab && this.overlay?.contains(tab)) {
        const tabIndex = this.tabs.indexOf(tab);
        let nextIndex = null;
        if (event.key === 'ArrowRight') nextIndex = (tabIndex + 1) % this.tabs.length;
        if (event.key === 'ArrowLeft') nextIndex = (tabIndex - 1 + this.tabs.length) % this.tabs.length;
        if (event.key === 'Home') nextIndex = 0;
        if (event.key === 'End') nextIndex = this.tabs.length - 1;
        if (nextIndex !== null) {
          event.preventDefault();
          const nextTab = this.tabs[nextIndex];
          this.setTab(nextTab.dataset.zmTab, true);
          nextTab.focus({ preventScroll: true });
        }
        return;
      }

      if (
        (event.key === 'ArrowDown' || event.key === 'ArrowUp') &&
        this.activeTab === 'pieces' &&
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !this.isTypingTarget(event)
      ) {
        event.preventDefault();
        this.cycleCategory(event.key === 'ArrowDown' ? 1 : -1, target);
      }
      return;
    }

    if (
      event.key === '/' &&
      !event.defaultPrevented &&
      !event.repeat &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !this.isTypingTarget(event) &&
      !this.hasOpenDialog(event)
    ) {
      event.preventDefault();
      this.openSearch();
    }
  }

  getFocusable() {
    if (!this.overlay) return [];
    const selector =
      'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
    return [...this.overlay.querySelectorAll(selector)].filter((element) => {
      if (element.tabIndex < 0) return false;
      if (element.closest('[hidden], [inert]')) return false;
      if (element.getAttribute('aria-hidden') === 'true') return false;
      return Boolean(element.offsetWidth || element.offsetHeight || element.getClientRects().length);
    });
  }

  trapFocus(event) {
    const focusable = this.getFocusable();
    if (!focusable.length) {
      event.preventDefault();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;

    if (event.shiftKey) {
      if (active === first || !this.overlay.contains(active)) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      }
      return;
    }

    if (active === last || !this.overlay.contains(active)) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  }

  /* ---------- compact fixed bar ---------- */

  initCompactObserver() {
    if (!this.compact || !this.header) return;

    this.compact.setAttribute('aria-hidden', 'true');
    this.compact.inert = true;

    if ('IntersectionObserver' in window) {
      this.intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[entries.length - 1];
          if (!entry) return;
          this.compactWanted = !entry.isIntersecting;
          this.applyCompactState();
        },
        { threshold: 0.01 }
      );
      this.intersectionObserver.observe(this.header);
      return;
    }

    const onScroll = () => {
      const rect = this.header.getBoundingClientRect();
      this.compactWanted = rect.bottom <= 0;
      this.applyCompactState();
    };
    window.addEventListener('scroll', onScroll, { passive: true, signal: this.abort.signal });
    onScroll();
  }

  applyCompactState() {
    if (!this.compact) return;
    const show = this.compactWanted && !this.isOpen;
    this.compact.classList.toggle('is-stuck', show);
    this.compact.setAttribute('aria-hidden', show ? 'false' : 'true');
    this.compact.inert = !show;
  }
}

if (!customElements.get('ziad-masthead')) {
  customElements.define('ziad-masthead', ZiadMasthead);
}
