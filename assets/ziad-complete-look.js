if (!customElements.get('ziad-complete-look')) {
  customElements.define('ziad-complete-look', class extends HTMLElement {
    connectedCallback() {
      this.controller?.abort();
      this.controller = new AbortController();
      const { signal } = this.controller;
      this.addButton = this.querySelector('[data-look-add]');
      this.message = this.querySelector('[data-look-message]');
      this.cartLink = this.querySelector('[data-look-cart]');
      this.viewButton = this.querySelector('[data-look-view]');
      this.money = new Intl.NumberFormat(document.documentElement.lang || 'en', {
        style: 'currency',
        currency: this.dataset.currency,
      });
      this.pieces = [...this.querySelectorAll('[data-look-piece]')].map((card) => {
        const select = card.querySelector('[data-look-select]');
        const image = card.querySelector('[data-look-image-link] img:not(.zt-outfit-piece__alternate)');
        const options = select ? [...select.options].slice(1) : [];
        return { card, select, image, options, src: image?.getAttribute('src'), srcset: image?.getAttribute('srcset') };
      });
      this.pieces.forEach(({ card, select, options }) => {
        if (!select) return;
        select.hidden = false;
        card.querySelector('[data-look-pick]').hidden = false;
        if (options.length === 1) select.value = options[0].value;
      });

      const productInfo = document.querySelector('product-info.okanosh-pdp');
      if (productInfo?.dataset.productId === this.dataset.productId) {
        const jump = productInfo.querySelector('[data-look-jump]');
        if (jump) jump.hidden = false;
        this.unsubscribe = subscribe(PUB_SUB_EVENTS.variantChange, ({ data }) => {
          if (data.sectionId !== productInfo.dataset.section) return;
          const colour = data.variant?.options?.[Number(this.dataset.colourIndex)] || '';
          this.updateColour(colour);
          const thumbnail = this.querySelector('.zt-outfit__anchor img');
          if (thumbnail && data.variant?.featured_image?.src) {
            thumbnail.removeAttribute('srcset');
            thumbnail.src = data.variant.featured_image.src;
          }
        });
      }

      this.addEventListener('change', (event) => {
        const piece = this.pieces.find(({ select }) => select === event.target);
        if (piece) {
          piece.card.querySelector('[data-look-include]').checked = Boolean(piece.select.value);
          this.updatePiece(piece);
          this.updateView();
        }
        this.updateTotal();
      }, { signal });

      this.viewButton.addEventListener('click', () => {
        const alternate = this.viewButton.getAttribute('aria-pressed') !== 'true';
        this.viewButton.setAttribute('aria-pressed', String(alternate));
        this.classList.toggle('zt-outfit--alternate', alternate);
      }, { signal });
      this.querySelector('[data-look-summary]').hidden = !this.pieces.some(({ select }) => select);
      this.addButton.addEventListener('click', () => this.addPieces(), { signal });
      this.updateColour(this.dataset.colour);
    }

    disconnectedCallback() {
      this.controller?.abort();
      this.unsubscribe?.();
    }

    updateColour(colour) {
      this.colour = colour.trim().toLowerCase();
      this.querySelector('[data-look-anchor-colour]').textContent = colour;
      this.pieces.forEach((piece) => {
        if (!piece.select) return;
        const chosen = piece.select.value;
        const same = (option) => this.colour && option.dataset.colour.trim().toLowerCase() === this.colour;
        const matches = piece.options.filter(same);
        const others = piece.options.filter((option) => !same(option));
        piece.select.append(...matches, ...others);
        piece.select.value = chosen;
        piece.suggested = matches[0];
        this.updatePiece(piece);
      });
      this.updateView();
      this.updateTotal();
    }

    updateView() {
      this.viewButton.hidden = !this.querySelector('.zt-outfit-piece:not(.zt-outfit-piece--variant-image) .zt-outfit-piece__alternate');
      if (this.viewButton.hidden) {
        this.viewButton.setAttribute('aria-pressed', 'false');
        this.classList.remove('zt-outfit--alternate');
      }
    }

    updatePiece(piece) {
      const { card, select, image, src, srcset } = piece;
      const selection = select.value ? select.selectedOptions[0] : null;
      const preview = selection || piece.suggested;
      const include = card.querySelector('[data-look-include]');
      include.disabled = !selection;
      if (!selection) include.checked = false;

      const match = card.querySelector('[data-look-match]');
      const matchingColour = preview?.dataset.colour?.trim().toLowerCase();
      match.hidden = !this.colour || matchingColour !== this.colour;
      match.textContent = match.hidden ? '' : `Matches ${preview.dataset.colour}`;
      card.querySelector('[data-look-price]').textContent = (preview || piece.options[0]).dataset.money;

      for (const link of card.querySelectorAll('[data-look-link], [data-look-image-link]')) {
        link.dataset.baseUrl ||= link.getAttribute('href');
        link.href = preview?.dataset.url || link.dataset.baseUrl;
      }
      if (!image) return;
      const variantImage = preview?.dataset.image;
      if (variantImage) {
        image.removeAttribute('srcset');
        if (image.getAttribute('src') !== variantImage) image.src = variantImage;
      } else {
        if (image.getAttribute('src') !== src) image.src = src;
        if (srcset) image.setAttribute('srcset', srcset);
      }
      card.classList.toggle('zt-outfit-piece--variant-image', Boolean(variantImage && variantImage !== src));
    }

    selections() {
      return this.pieces.flatMap(({ card, select }) => {
        if (!select?.value || !card.querySelector('[data-look-include]').checked) return [];
        return [select.selectedOptions[0]];
      });
    }

    updateTotal() {
      const selected = this.selections();
      const count = selected.length;
      const amount = selected.reduce((total, option) => total + Number(option.dataset.amount), 0);
      this.querySelector('[data-look-count]').textContent = count ? `${count} ${count === 1 ? 'piece' : 'pieces'} selected` : 'Choose a piece';
      this.querySelector('[data-look-total]').textContent = count ? this.money.format(amount / 100) : '';
      this.addButton.disabled = !count || Boolean(this.adding);
    }

    async addPieces() {
      const selected = this.selections();
      if (this.adding || !selected.length) return;
      this.adding = true;
      this.message.hidden = true;
      this.cartLink.hidden = true;
      this.updateTotal();
      const drawer = document.querySelector('cart-drawer');
      const sections = drawer?.getSectionsToRender().map(({ id }) => id);
      const items = selected.map(({ value }) => ({ id: Number(value), quantity: 1 }));

      try {
        const response = await fetch(this.dataset.addUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ items, sections, sections_url: window.location.pathname }),
        });
        const payload = await response.json();
        if (!response.ok || payload.status) {
          throw new Error(typeof payload.description === 'string' ? payload.description : 'The cart could not add these pieces.');
        }
        if (!drawer || !sections.every((id) => payload.sections?.[id])) {
          window.location.assign(this.dataset.cartUrl);
          return;
        }
        try {
          drawer.setActiveElement(this.addButton);
          drawer.renderContents(payload);
          await publish(PUB_SUB_EVENTS.cartUpdate, { source: 'ziad-complete-look', cartData: payload });
        } catch {
          window.location.assign(this.dataset.cartUrl);
          return;
        }
        this.pieces.forEach(({ card, select }) => {
          const include = card.querySelector('[data-look-include]');
          if (include && selected.includes(select.selectedOptions[0])) include.checked = false;
        });
        this.message.textContent = 'Selected pieces added to your cart.';
        this.message.hidden = false;
      } catch (error) {
        this.message.textContent = `${error.message} Check your cart before trying again.`;
        this.message.hidden = false;
        this.cartLink.hidden = false;
      } finally {
        this.adding = false;
        this.updateTotal();
      }
    }
  });
}
