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
      this.offer = this.querySelector('[data-look-bundle]');
      this.addLabel = this.querySelector('[data-look-add-label]');
      this.choices = this.querySelector('[data-look-choices]');
      this.boardItems = this.querySelector('[data-look-board-items]');
      this.boardEmpty = this.querySelector('[data-look-board-empty]');
      this.size = this.dataset.size || '';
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
      this.pieces.forEach((piece) => {
        const { card, select, options } = piece;
        if (!select) return;
        select.hidden = false;
        card.querySelector('[data-look-pick]').hidden = false;
        if (select.hasAttribute('data-look-one-size')) select.value = options[0].value;
        this.buildChoices(piece, signal);
      });

      if (this.pieces.length > 1) this.choices.hidden = false;
      this.showPiece(this.pieces[0], false);
      this.choices.addEventListener('click', (event) => {
        const choice = event.target.closest('[data-look-choice]');
        if (!choice) return;
        this.showPiece(this.pieces.find(({ card }) => card.dataset.lookPiece === choice.dataset.lookChoice), true);
        choice.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }, { signal });

      this.boardItems.addEventListener('click', (event) => {
        const remove = event.target.closest('[data-remove-piece]');
        if (!remove) return;
        const piece = this.pieces.find(({ card }) => card.dataset.lookPiece === remove.dataset.removePiece);
        const checkbox = piece?.card.querySelector('[data-look-include]');
        if (!checkbox) return;
        checkbox.checked = false;
        this.showPiece(piece);
        this.updateTotal();
        const choice = [...this.choices.children].find((button) => button.dataset.lookChoice === piece.card.dataset.lookPiece);
        (this.choices.hidden ? checkbox : choice)?.focus();
      }, { signal });

      const productInfo = document.querySelector('product-info.okanosh-pdp');
      if (productInfo?.dataset.productId === this.dataset.productId) {
        productInfo.querySelectorAll('[data-look-jump]').forEach((jump) => { jump.hidden = false; });
        this.unsubscribe = subscribe(PUB_SUB_EVENTS.variantChange, ({ data }) => {
          if (data.sectionId !== productInfo.dataset.section) return;
          const colour = data.variant?.options?.[Number(this.dataset.colourIndex)] || this.dataset.colour;
          this.size = data.variant?.options?.[Number(this.dataset.sizeIndex)] || '';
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
          const choice = piece.select.selectedOptions[0];
          if (choice?.value) piece.chosenShade = this.shade(choice.dataset.colour);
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
      this.colour = this.dataset.matchByColor === 'false' ? '' : this.shade(colour);
      this.querySelector('[data-look-anchor-colour]').textContent = colour;
      this.pieces.forEach((piece) => {
        if (!piece.select) return;
        const chosen = piece.select.value;
        const same = (option) => this.colour && this.shade(option.dataset.colour) === this.colour;
        const matches = piece.options.filter(same);
        const others = piece.options.filter((option) => !same(option));
        piece.select.append(...matches, ...others);
        piece.select.value = chosen;
        if (!chosen && !piece.manualShade) {
          piece.chosenShade = this.shade((matches[0] || piece.options[0]).dataset.colour);
        }
        if (chosen) piece.chosenShade = this.shade(piece.select.selectedOptions[0].dataset.colour);
        piece.suggested = matches[0];
        this.updatePiece(piece);
      });
      this.updateView();
      this.updateTotal();
    }

    shade(value) {
      return (value || '').trim().toLowerCase().replace(/\bgray\b/g, 'grey');
    }

    showPiece(piece, scroll = false) {
      if (!piece) return;
      this.activePiece = piece;
      this.pieces.forEach(({ card }) => {
        card.hidden = false;
        card.classList.toggle('is-active-piece', card === piece.card);
      });
      for (const choice of this.choices.children) {
        choice.setAttribute('aria-pressed', String(choice.dataset.lookChoice === piece.card.dataset.lookPiece));
      }
      if (scroll) {
        piece.card.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
      this.updateView();
    }

    buildChoices(piece, signal) {
      const { card, select, options } = piece;
      const controls = card.querySelector('[data-look-controls]');
      controls.replaceChildren();
      if (select.hasAttribute('data-look-one-size')) {
        select.hidden = true;
        const detail = document.createElement('p');
        detail.textContent = 'One size';
        controls.append(detail);
        controls.hidden = false;
        return;
      }
      if (select.hasAttribute('data-look-combined')) return;
      const colours = new Map();
      const sizes = new Set();
      const combinations = new Set();
      for (const option of options) {
        const { colour, size, swatch } = option.dataset;
        const normalized = this.shade(colour);
        const key = JSON.stringify([normalized, size]);
        if (combinations.has(key) || (!normalized && !size)) return;
        combinations.add(key);
        if (normalized && !colours.has(normalized)) colours.set(normalized, { colour, swatch });
        if (size) sizes.add(size);
      }

      controls.hidden = false;
      select.hidden = true;
      const group = (label) => {
        const element = document.createElement('fieldset');
        const legend = document.createElement('legend');
        legend.textContent = label;
        element.append(legend);
        controls.append(element);
        return element;
      };
      const button = (label, value, parent) => {
        const element = document.createElement('button');
        element.type = 'button';
        element.textContent = label;
        element.value = value;
        element.setAttribute('aria-pressed', 'false');
        parent.append(element);
        return element;
      };

      piece.shadeButtons = [];
      piece.sizeButtons = [];
      if (colours.size === 1 && sizes.size) {
        const detail = document.createElement('p');
        detail.textContent = colours.values().next().value.colour;
        controls.append(detail);
      } else if (colours.size) {
        const colourGroup = group('Colour');
        for (const [value, { colour, swatch }] of colours) {
          const control = button(colour, value, colourGroup);
          if (swatch) {
            const dot = document.createElement('span');
            dot.className = 'zt-outfit-piece__swatch';
            dot.style.backgroundColor = swatch;
            control.prepend(dot);
          }
          piece.shadeButtons.push(control);
          control.addEventListener('click', () => {
            if (piece.chosenShade === value && select.value) return;
            piece.chosenShade = value;
            piece.manualShade = true;
            const variants = options.filter((option) => this.shade(option.dataset.colour) === value);
            select.value = variants.length === 1 && !variants[0].dataset.size ? variants[0].value : '';
            select.dispatchEvent(new Event('change', { bubbles: true }));
          }, { signal });
        }
      }
      if (sizes.size) {
        const sizeGroup = group('Size');
        for (const size of sizes) {
          const control = button(size, size, sizeGroup);
          piece.sizeButtons.push(control);
          control.addEventListener('click', () => {
            const variant = options.find((option) => this.shade(option.dataset.colour) === (piece.chosenShade || '') && option.dataset.size === size);
            if (!variant) return;
            select.value = variant.value;
            select.dispatchEvent(new Event('change', { bubbles: true }));
          }, { signal });
        }
      }
    }

    refreshChoices(piece, selection) {
      piece.shadeButtons?.forEach((button) => {
        button.setAttribute('aria-pressed', String(button.value === piece.chosenShade));
      });
      piece.sizeButtons?.forEach((button) => {
        const available = piece.options.some((option) => this.shade(option.dataset.colour) === (piece.chosenShade || '') && option.dataset.size === button.value);
        const suggested = available && this.dataset.sizeSync === 'true' && button.value === this.size;
        button.disabled = !available;
        button.classList.toggle('is-suggested', suggested);
        button.setAttribute('aria-label', suggested ? `${button.value}, matches your selected size` : button.value);
        button.setAttribute('aria-pressed', String(selection?.dataset.size === button.value));
      });
    }

    updateView() {
      const hasAlternate = this.pieces.some(({ card }) =>
        card.matches(':not(.zt-outfit-piece--variant-image):has(.zt-outfit-piece__alternate)')
      );
      this.viewButton.hidden = !hasAlternate;
      if (this.viewButton.hidden) {
        this.viewButton.setAttribute('aria-pressed', 'false');
        this.classList.remove('zt-outfit--alternate');
      }
    }

    updatePiece(piece) {
      const { card, select, image, src, srcset } = piece;
      const selection = select.value ? select.selectedOptions[0] : null;
      const preview = selection || piece.options.find((option) => piece.chosenShade && this.shade(option.dataset.colour) === piece.chosenShade) || piece.suggested;
      this.refreshChoices(piece, selection);
      const stock = card.querySelector('[data-look-stock]');
      stock.hidden = !selection?.dataset.stock;
      stock.textContent = stock.hidden ? '' : `Only ${selection.dataset.stock} left`;
      const include = card.querySelector('[data-look-include]');
      include.disabled = !selection;
      if (!selection) include.checked = false;

      const match = card.querySelector('[data-look-match]');
      const matchingColour = this.shade(preview?.dataset.colour);
      match.hidden = !this.colour || matchingColour !== this.colour;
      match.textContent = match.hidden ? '' : `Matches ${preview.dataset.colour}`;
      const previewOptions = piece.options.filter((option) => this.shade(option.dataset.colour) === (piece.chosenShade || ''));
      const prices = (previewOptions.length ? previewOptions : piece.options).map((option) => Number(option.dataset.amount));
      const minPrice = Math.min(...prices);
      const displayPrice = selection || piece.options.find((option) => Number(option.dataset.amount) === minPrice);
      const prefix = !selection && minPrice !== Math.max(...prices) ? 'From ' : '';
      card.querySelector('[data-look-price]').textContent = prefix + displayPrice.dataset.money;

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

    updateBoard(selected) {
      const key = selected.map(({ value }) => value).join(',');
      if (key === this.boardKey) return;
      this.boardKey = key;
      const items = [];
      for (const { card, select, image } of this.pieces) {
        const option = select?.selectedOptions[0];
        const included = selected.includes(option);
        const choice = [...this.choices.children].find((button) => button.dataset.lookChoice === card.dataset.lookPiece);
        if (choice) choice.classList.toggle('is-included', included);
        if (!included) continue;
        const name = card.querySelector('[data-look-link]').textContent.trim();
        const item = document.createElement('li');
        if (image) {
          const photo = document.createElement('img');
          photo.src = option.dataset.image || image.currentSrc || image.src;
          photo.alt = '';
          photo.width = 72;
          photo.height = 90;
          item.append(photo);
        }
        const detail = document.createElement('div');
        const title = document.createElement('strong');
        const variant = document.createElement('span');
        const remove = document.createElement('button');
        title.textContent = name;
        variant.textContent = option.textContent.trim();
        remove.type = 'button';
        remove.dataset.removePiece = card.dataset.lookPiece;
        remove.textContent = 'Remove';
        remove.setAttribute('aria-label', `Remove ${name} from your look`);
        detail.append(title, variant, remove);
        item.append(detail);
        items.push(item);
      }
      this.boardItems.replaceChildren(...items);
      this.boardItems.hidden = !items.length;
      this.boardEmpty.hidden = Boolean(items.length) || !this.pieces.some(({ select }) => select);
    }

    updateTotal() {
      const selected = this.selections();
      this.updateBoard(selected);
      const count = selected.length;
      const amount = selected.reduce((total, option) => total + Number(option.dataset.amount), 0);
      this.querySelector('[data-look-count]').textContent = count ? `${count} ${count === 1 ? 'piece' : 'pieces'} selected` : 'Choose a piece';
      this.querySelector('[data-look-total]').textContent = count ? this.money.format(amount / 100) : '';
      this.addButton.disabled = !count || Boolean(this.adding);
      this.addLabel.textContent = this.adding ? 'Adding pieces…' : 'Add selected pieces';
      if (this.offer) this.offer.hidden = count < 2;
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
