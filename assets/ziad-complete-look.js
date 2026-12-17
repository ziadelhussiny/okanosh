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
      this.bundleEl = this.querySelector('[data-look-bundle]');
      this.money = new Intl.NumberFormat(document.documentElement.lang || 'en', {
        style: 'currency',
        currency: this.dataset.currency,
      });
      this.sizeSync = this.dataset.sizeSync === 'true';
      this.pieces = [...this.querySelectorAll('[data-look-piece]')].map((card) => {
        const select = card.querySelector('[data-look-select]');
        const image = card.querySelector('[data-look-image-link] img:not(.zt-outfit-piece__alternate)');
        const options = select ? [...select.options].slice(1) : [];
        const swatches = [...card.querySelectorAll('[data-look-swatch]')];
        const sizes = [...card.querySelectorAll('[data-look-size]')];
        const include = card.querySelector('[data-look-include]');
        return {
          card, select, image, options, swatches, sizes, include,
          src: image?.getAttribute('src'), srcset: image?.getAttribute('srcset'),
          currentColour: null, currentSize: null, currentVariant: null,
        };
      });

      this.pieces.forEach(({ card, select, options }) => {
        if (!select) return;
        select.hidden = false;
        card.querySelector('[data-look-pick]').hidden = false;
        if (options.length === 1) select.value = options[0].value;
      });

      // Initial colour + size from PDP
      this.updateColour(this.dataset.colour);
      if (this.sizeSync && this.dataset.size) {
        this.updateSize(this.dataset.size);
      }

      const productInfo = document.querySelector('product-info.okanosh-pdp');
      if (productInfo?.dataset.productId === this.dataset.productId) {
        const jump = productInfo.querySelector('[data-look-jump]');
        if (jump) jump.hidden = false;
        this.unsubscribe = subscribe(PUB_SUB_EVENTS.variantChange, ({ data }) => {
          if (data.sectionId !== productInfo.dataset.section) return;
          const colour = data.variant?.options?.[Number(this.dataset.colourIndex)] || '';
          const size = data.variant?.options?.[Number(this.dataset.sizeIndex)] || '';
          this.updateColour(colour);
          if (this.sizeSync && size) this.updateSize(size);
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

      // Colour swatch clicks
      this.addEventListener('click', (event) => {
        const swatch = event.target.closest('[data-look-swatch]');
        if (swatch) {
          event.preventDefault();
          const piece = this.pieces.find(({ card }) => card.contains(swatch));
          if (piece) this.selectColour(piece, swatch.dataset.value, swatch.dataset.variantId);
          return;
        }
        const size = event.target.closest('[data-look-size]');
        if (size) {
          event.preventDefault();
          const piece = this.pieces.find(({ card }) => card.contains(size));
          if (piece) this.selectSize(piece, size.dataset.value, size.dataset.variantId);
          return;
        }
      }, { signal });

      this.viewButton.addEventListener('click', () => {
        const alternate = this.viewButton.getAttribute('aria-pressed') !== 'true';
        this.viewButton.setAttribute('aria-pressed', String(alternate));
        this.classList.toggle('zt-outfit--alternate', alternate);
      }, { signal });
      this.querySelector('[data-look-summary]').hidden = !this.pieces.some(({ select }) => select);
      this.addButton.addEventListener('click', () => this.addPieces(), { signal });
      this.updateView();
      this.updateTotal();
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
        piece.currentColour = this.colour;
        this.updatePiece(piece);
      });
      this.updateView();
      this.updateTotal();
    }

    updateSize(size) {
      this.size = size.trim();
      this.pieces.forEach((piece) => {
        if (!piece.select) return;
        const chosen = piece.select.value;
        const same = (option) => this.size && option.dataset.size.trim() === this.size;
        const matches = piece.options.filter(same);
        const others = piece.options.filter((option) => !same(option));
        piece.select.append(...matches, ...others);
        piece.select.value = chosen;
        piece.currentSize = this.size;
        this.updatePiece(piece);
      });
      this.updateView();
      this.updateTotal();
    }

    selectColour(piece, colour, variantId) {
      piece.currentColour = colour.trim().toLowerCase();
      const option = piece.options.find((o) => o.dataset.colour.trim().toLowerCase() === piece.currentColour && (!variantId || o.value === variantId));
      if (option) {
        piece.select.value = option.value;
        piece.select.dispatchEvent(new Event('change', { bubbles: true }));
      }
      this.updatePiece(piece);
    }

    selectSize(piece, size, variantId) {
      piece.currentSize = size.trim();
      const option = piece.options.find((o) => o.dataset.size.trim() === piece.currentSize && (!variantId || o.value === variantId));
      if (option) {
        piece.select.value = option.value;
        piece.select.dispatchEvent(new Event('change', { bubbles: true }));
      }
      this.updatePiece(piece);
    }

    updateView() {
      this.viewButton.hidden = !this.querySelector('.zt-outfit-piece:not(.zt-outfit-piece--variant-image) .zt-outfit-piece__alternate');
      if (this.viewButton.hidden) {
        this.viewButton.setAttribute('aria-pressed', 'false');
        this.classList.remove('zt-outfit--alternate');
      }

      // Swatch / size active states
      this.pieces.forEach((piece) => {
        piece.swatches.forEach((s) => {
          const match = piece.currentColour && s.dataset.value.trim().toLowerCase() === piece.currentColour;
          s.setAttribute('data-selected', match ? 'true' : 'false');
        });
        piece.sizes.forEach((s) => {
          const match = piece.currentSize && s.dataset.value.trim() === piece.currentSize;
          s.setAttribute('data-selected', match ? 'true' : 'false');
        });
      });
    }

    updatePiece(piece) {
      const { card, select, image, src, srcset } = piece;
      const selection = select.value ? select.selectedOptions[0] : null;
      const preview = selection || piece.options[0];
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

      // Stock badge
      const stockEl = card.querySelector('[data-look-stock]');
      if (stockEl && selection) {
        const stock = Number(selection.dataset.stock || 0);
        if (stock === 0) {
          stockEl.className = 'zt-stock zt-stock--out';
          stockEl.textContent = 'Out of stock';
        } else if (stock <= 2) {
          stockEl.className = 'zt-stock zt-stock--low';
          stockEl.textContent = `Low stock: ${stock} left`;
        } else {
          stockEl.className = 'zt-stock zt-stock--ok';
          stockEl.textContent = 'In stock';
        }
      }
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
      const countEl = this.querySelector('[data-look-count]');
      const totalEl = this.querySelector('[data-look-total]');
      countEl.textContent = count ? `${count} ${count === 1 ? 'piece' : 'pieces'} selected` : 'Choose a piece';
      totalEl.textContent = count ? this.money.format(amount / 100) : '';
      this.addButton.disabled = !count || Boolean(this.adding);

      // Bundle discount text
      if (this.bundleEl && count >= 2) {
        this.bundleEl.hidden = false;
      } else if (this.bundleEl) {
        this.bundleEl.hidden = true;
      }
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