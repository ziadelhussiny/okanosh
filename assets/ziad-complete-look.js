(() => {
  const SHADE_ALIASES = {
    gray: 'grey',
    'light gray': 'light grey',
    'dark gray': 'charcoal',
    graphite: 'charcoal',
    'dark grey': 'charcoal',
    'off-white': 'off-white',
    'off white': 'off-white',
    ecru: 'cream',
    ivory: 'cream',
    chocolate: 'brown',
    espresso: 'brown',
    mocha: 'brown',
    camel: 'beige',
    sand: 'beige',
    taupe: 'beige',
    stone: 'beige',
    sage: 'olive',
    khaki: 'olive',
    'olive green': 'olive',
    wine: 'burgundy',
    maroon: 'burgundy',
    'dark red': 'burgundy',
    'midnight blue': 'navy',
    'dark blue': 'navy',
    'light blue': 'sky blue',
    indigo: 'denim',
    terracotta: 'coral',
    rust: 'coral',
  };

  const SHADE_INFO = {
    black: { tone: 'neutral', level: 'dark', family: 'achromatic' },
    white: { tone: 'neutral', level: 'light', family: 'achromatic' },
    'off-white': { tone: 'warm', level: 'light', family: 'neutral' },
    cream: { tone: 'warm', level: 'light', family: 'neutral' },
    beige: { tone: 'warm', level: 'light', family: 'earth' },
    brown: { tone: 'warm', level: 'dark', family: 'earth' },
    grey: { tone: 'cool', level: 'mid', family: 'achromatic' },
    'light grey': { tone: 'cool', level: 'light', family: 'achromatic' },
    charcoal: { tone: 'cool', level: 'dark', family: 'achromatic' },
    navy: { tone: 'cool', level: 'dark', family: 'blue' },
    blue: { tone: 'cool', level: 'mid', family: 'blue' },
    'sky blue': { tone: 'cool', level: 'light', family: 'blue' },
    denim: { tone: 'cool', level: 'mid', family: 'denim' },
    olive: { tone: 'warm', level: 'mid', family: 'earth' },
    green: { tone: 'cool', level: 'mid', family: 'green' },
    red: { tone: 'warm', level: 'mid', family: 'red' },
    burgundy: { tone: 'warm', level: 'dark', family: 'red' },
    coral: { tone: 'warm', level: 'mid', family: 'red' },
    pink: { tone: 'warm', level: 'light', family: 'red' },
    yellow: { tone: 'warm', level: 'light', family: 'yellow' },
    purple: { tone: 'cool', level: 'mid', family: 'purple' },
  };

  const COMPAT_CATEGORIES = {
    tops: ['bottoms', 'outerwear', 'cardigans', 'footwear', 'bags', 'accessories'],
    bottoms: ['tops', 'outerwear', 'cardigans', 'footwear', 'bags', 'accessories'],
    outerwear: ['bottoms', 'tops', 'dresses', 'cardigans', 'footwear', 'bags', 'accessories'],
    cardigans: ['bottoms', 'tops', 'dresses', 'outerwear', 'footwear', 'bags', 'accessories'],
    dresses: ['outerwear', 'cardigans', 'footwear', 'bags', 'accessories'],
    sets: ['outerwear', 'cardigans', 'footwear', 'bags', 'accessories'],
    other: ['bottoms', 'tops', 'outerwear', 'cardigans', 'accessories'],
  };

  function normalizeShade(raw) {
    const clean = (raw || '').trim().toLowerCase().replace(/[_]+/g, ' ').replace(/\s+/g, ' ');
    if (!clean) return '';
    return SHADE_ALIASES[clean] || clean;
  }

  function scoreColorHarmony(anchorShade, candShade) {
    const a = normalizeShade(anchorShade);
    const c = normalizeShade(candShade);
    if (!a || !c) return { points: 14, relation: 'neutral-fallback' };
    if (a === c) return { points: 25, relation: 'monochrome' };

    const infoA = SHADE_INFO[a] || { tone: 'neutral', level: 'mid', family: a };
    const infoC = SHADE_INFO[c] || { tone: 'neutral', level: 'mid', family: c };

    if (infoA.family === 'denim' || infoC.family === 'denim') {
      return { points: 22, relation: 'denim-versatile' };
    }
    if (infoA.family === infoC.family) {
      return { points: 23, relation: 'tonal' };
    }
    if (infoA.tone === 'neutral' || infoC.tone === 'neutral' || infoC.family === 'neutral' || infoA.family === 'neutral') {
      return { points: 22, relation: 'neutral-pair' };
    }
    if (infoA.tone === infoC.tone) {
      return { points: 18, relation: `${infoA.tone}-harmony` };
    }
    if (infoA.level !== infoC.level) {
      return { points: 15, relation: 'controlled-contrast' };
    }
    return { points: 10, relation: 'contrast' };
  }

  function parseMeta(raw) {
    if (!raw) return {};
    try { return JSON.parse(raw); } catch { return {}; }
  }

  function scoreCandidate(anchorMeta, candMeta, anchorShade, candShade, weights) {
    const allowed = COMPAT_CATEGORIES[anchorMeta.category] || COMPAT_CATEGORIES.other;
    const catIdx = allowed.indexOf(candMeta.category);
    const catPoints = catIdx === 0 ? 25 : catIdx === 1 ? 23 : catIdx === 2 ? 21 : catIdx >= 0 ? 18 : 4;

    const colorResult = scoreColorHarmony(anchorShade, candShade);
    const colorPoints = Math.round((colorResult.points / 25) * weights.color);

    let stylePoints = 10;
    if (anchorMeta.style && candMeta.style) {
      if (anchorMeta.style === candMeta.style) stylePoints = 15;
      else if (anchorMeta.style === 'casual' || candMeta.style === 'casual') stylePoints = 12;
      else if (
        (anchorMeta.style === 'lounge' && candMeta.style === 'tailored') ||
        (anchorMeta.style === 'statement' && candMeta.style === 'statement')
      ) stylePoints = 5;
    }
    stylePoints = Math.round((stylePoints / 15) * weights.style);

    let fitPoints = 7;
    if (anchorMeta.fit && candMeta.fit) {
      if (anchorMeta.fit === 'relaxed' && (candMeta.fit === 'tailored' || candMeta.fit === 'fitted' || candMeta.fit === 'cropped')) fitPoints = 10;
      else if (anchorMeta.fit === 'fitted' && candMeta.fit === 'relaxed') fitPoints = 10;
      else if (anchorMeta.fit === candMeta.fit) fitPoints = 8;
    }

    let fabricPoints = 7;
    if (anchorMeta.fabric && candMeta.fabric) {
      if (anchorMeta.fabric === candMeta.fabric) fabricPoints = 10;
      else if (candMeta.fabric === 'denim' || anchorMeta.fabric === 'denim' || candMeta.fabric === 'cotton' || anchorMeta.fabric === 'linen') fabricPoints = 9;
    }

    let seasonPoints = 4;
    if (anchorMeta.season && candMeta.season) {
      if (anchorMeta.season === candMeta.season || anchorMeta.season === 'all' || candMeta.season === 'all') seasonPoints = 5;
      else seasonPoints = 1;
    }

    let occasionPoints = 4;
    if (anchorMeta.occasion && candMeta.occasion) {
      const aOcc = anchorMeta.occasion.split(',');
      const cOcc = candMeta.occasion.split(',');
      occasionPoints = aOcc.some((o) => cOcc.includes(o)) ? 5 : 2;
    }

    let formalityPoints = 4;
    if (anchorMeta.formality && candMeta.formality) {
      formalityPoints = anchorMeta.formality === candMeta.formality ? 5 : 3;
    }

    let bonus = 0;
    let penalty = 0;
    const isSetMatch = Boolean(anchorMeta.setId && candMeta.setId && anchorMeta.setId === candMeta.setId);
    if (isSetMatch) bonus += weights.set;
    if (anchorMeta.pattern && candMeta.pattern && anchorMeta.pattern !== 'solid' && candMeta.pattern !== 'solid' && anchorMeta.pattern === candMeta.pattern) {
      penalty += 8;
    }
    if (seasonPoints === 1) penalty += 10;

    const maxPossible = 25 + weights.color + weights.style + 10 + 10 + 5 + 5 + 5;
    const rawTotal = Math.max(0, catPoints + colorPoints + stylePoints + fitPoints + fabricPoints + seasonPoints + occasionPoints + formalityPoints + bonus - penalty);
    const normalized = Math.min(100, Math.round((rawTotal / maxPossible) * 100));

    let reason = '';
    if (isSetMatch) reason = 'Matching set';
    else if (colorResult.relation === 'monochrome') reason = 'Tonal outfit combination';
    else if (colorResult.relation === 'neutral-pair' || colorResult.relation === 'denim-versatile') reason = 'Coordinated neutral tones';
    else if (fabricPoints === 10) reason = 'Matching fabric & texture';
    else if (fitPoints === 10) reason = 'Complements the silhouette';
    else if (candMeta.category === 'outerwear' || candMeta.category === 'cardigans') reason = 'Balanced layering piece';

    return {
      score: normalized,
      reason,
      colorRelation: colorResult.relation,
      isSetMatch,
      breakdown: { catPoints, colorPoints, stylePoints, fitPoints, fabricPoints, seasonPoints, occasionPoints, formalityPoints, bonus, penalty },
    };
  }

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
        this.cardsContainer = this.querySelector('.zt-outfit__cards');
        this.debugBox = this.querySelector('[data-look-debug-body]');

        this.anchorMeta = parseMeta(this.dataset.anchorMeta);
        this.mode = this.dataset.mode || 'outfit';
        this.limit = Number(this.dataset.limit) || 3;
        this.showReasons = this.dataset.showReasons !== 'false';
        this.weights = {
          color: Number(this.dataset.colorPriority) || 25,
          set: Number(this.dataset.setPriority) || 15,
          style: Number(this.dataset.stylePriority) || 15,
        };
        this.size = this.dataset.size || '';
        try {
          this.money = new Intl.NumberFormat(document.documentElement.lang || 'en', {
            style: 'currency',
            currency: this.dataset.currency || 'EGP',
          });
        } catch {
          this.money = new Intl.NumberFormat('en', { style: 'currency', currency: 'EGP' });
        }

        this.pieces = [...this.querySelectorAll('[data-look-piece]')].map((card, index) => {
          const select = card.querySelector('[data-look-select]');
          const image = card.querySelector('[data-look-image-link] img:not(.zt-outfit-piece__alternate)');
          const options = select ? [...select.options].slice(1) : [];
          return {
            index,
            card,
            select,
            image,
            options,
            meta: parseMeta(card.dataset.lookMeta),
            src: image?.getAttribute('src'),
            srcset: image?.getAttribute('srcset'),
          };
        });

        this.pieces.forEach((piece) => {
          const { card, select, options } = piece;
          if (!select) return;
          select.hidden = false;
          card.querySelector('[data-look-pick]').hidden = false;
          if (select.hasAttribute('data-look-one-size') && options[0]) select.value = options[0].value;
          this.buildChoices(piece, signal);
        });

        this.querySelectorAll('[data-look-mode]').forEach((tab) => {
          tab.addEventListener('click', () => {
            this.mode = tab.dataset.lookMode;
            this.querySelectorAll('[data-look-mode]').forEach((t) => {
              t.setAttribute('aria-selected', String(t === tab));
            });
            this.rankAndAssemble();
          }, { signal });
        });

        if (this.pieces.length > 1) this.choices.hidden = false;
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
          this.showPiece(piece, false);
          this.updateTotal();
          const choice = [...this.choices.children].find((button) => button.dataset.lookChoice === piece.card.dataset.lookPiece);
          (this.choices.hidden ? checkbox : choice)?.focus();
        }, { signal });

        const productInfo = document.querySelector('product-info.okanosh-pdp');
        if (productInfo?.dataset.productId === this.dataset.productId) {
          this.unsubscribe?.();
          productInfo.querySelectorAll('[data-look-jump]').forEach((jump) => { jump.hidden = false; });
          this.unsubscribe = subscribe(PUB_SUB_EVENTS.variantChange, ({ data }) => {
            if (data.sectionId !== productInfo.dataset.section) return;
            const nextColour = data.variant?.options?.[Number(this.dataset.colourIndex)] || this.dataset.colour;
            const nextSize = data.variant?.options?.[Number(this.dataset.sizeIndex)] || '';
            const colourChanged = this.shade(nextColour) !== this.colour;
            this.size = nextSize;

            const thumbnail = this.querySelector('.zt-outfit__anchor img');
            if (thumbnail && data.variant?.featured_image?.src) {
              thumbnail.removeAttribute('srcset');
              thumbnail.src = data.variant.featured_image.src;
            }

            if (colourChanged) {
              this.updateColour(nextColour);
            } else {
              this.pieces.forEach((piece) => {
                if (piece.select) this.refreshChoices(piece, piece.select.value ? piece.select.selectedOptions[0] : null);
              });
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

      shade(value) {
        return normalizeShade(value);
      }

      updateColour(colour) {
        this.colour = this.dataset.matchByColor === 'false' ? '' : this.shade(colour);
        this.querySelector('[data-look-anchor-colour]').textContent = colour;
        this.rankAndAssemble();
      }

      rankAndAssemble() {
        const startTime = performance.now();
        const scored = this.pieces.map((piece) => {
          let bestOpt = piece.options[0] || null;
          let bestEval = scoreCandidate(this.anchorMeta, piece.meta, this.colour, bestOpt?.dataset.colour || '', this.weights);

          for (const opt of piece.options) {
            const ev = scoreCandidate(this.anchorMeta, piece.meta, this.colour, opt.dataset.colour || '', this.weights);
            if (ev.score > bestEval.score) {
              bestEval = ev;
              bestOpt = opt;
            }
          }
          piece.eval = bestEval;
          piece.suggested = bestOpt;

          if (piece.select) {
            const chosen = piece.select.value;
            if (!chosen && !piece.manualShade && bestOpt) {
              piece.chosenShade = this.shade(bestOpt.dataset.colour);
            }
            if (chosen) {
              piece.chosenShade = this.shade(piece.select.selectedOptions[0].dataset.colour);
            }
          }
          return piece;
        });

        scored.sort((a, b) => (b.eval.score - a.eval.score) || (b.options.length - a.options.length) || (a.index - b.index));

        const chosen = [];
        const usedCats = new Set();
        for (const piece of scored) {
          if (chosen.length >= this.limit) break;
          if (this.mode === 'outfit' && piece.meta.category && piece.meta.category !== 'other' && usedCats.has(piece.meta.category)) {
            continue;
          }
          chosen.push(piece);
          if (piece.meta.category) usedCats.add(piece.meta.category);
        }
        if (chosen.length < this.limit) {
          for (const piece of scored) {
            if (chosen.length >= this.limit) break;
            if (!chosen.includes(piece)) chosen.push(piece);
          }
        }

        const chosenSet = new Set(chosen);
        const orderedCards = [...chosen, ...scored.filter((p) => !chosenSet.has(p))];
        if (this.cardsContainer) {
          this.cardsContainer.append(...orderedCards.map((p) => p.card));
        }
        this.pieces.forEach((piece) => {
          piece.card.hidden = !chosenSet.has(piece);
          if (piece.select) this.updatePiece(piece);
        });

        this.showPiece(chosen[0], false);
        this.updateView();
        this.updateTotal();

        if (window.gsap && !window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
          const visibleCards = chosen.map((p) => p.card).filter(Boolean);
          if (visibleCards.length) {
            window.gsap.fromTo(
              visibleCards,
              { opacity: 0.55, y: 10 },
              { opacity: 1, y: 0, duration: 0.42, stagger: 0.045, ease: 'power3.out', clearProps: 'opacity,transform' }
            );
          }
        }
        if (this.debugBox && this.dataset.debugMode === 'true') {
          const elapsed = (performance.now() - startTime).toFixed(2);
          this.debugBox.textContent = JSON.stringify({
            mode: this.mode,
            fallbackLevel: Number(this.dataset.fallbackLevel),
            anchorColour: this.colour,
            anchorMeta: this.anchorMeta,
            candidateCount: this.pieces.length,
            processingMs: Number(elapsed),
            selected: chosen.map((p) => ({
              title: p.card.querySelector('[data-look-link]')?.textContent.trim(),
              score: p.eval.score,
              reason: p.eval.reason,
              colorRelation: p.eval.colorRelation,
              source: p.meta.source,
              confidence: p.meta.confidence,
              breakdown: p.eval.breakdown,
            })),
          }, null, 2);
        }
      }

      showPiece(piece, scroll = false) {
        if (!piece) return;
        this.activePiece = piece;
        this.pieces.forEach(({ card }) => {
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
          if (combinations.has(key) || (!normalized && !size)) continue;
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
          !card.hidden && card.matches(':not(.zt-outfit-piece--variant-image):has(.zt-outfit-piece__alternate)')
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

        const reasonEl = card.querySelector('[data-look-reason]');
        if (reasonEl) {
          const text = this.showReasons && piece.eval?.reason ? piece.eval.reason : '';
          reasonEl.textContent = text;
          reasonEl.hidden = !text;
        }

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

        const compareEl = card.querySelector('[data-look-compare]');
        if (compareEl) {
          const hasCompare = Boolean(displayPrice?.dataset.compareMoney);
          compareEl.textContent = hasCompare ? displayPrice.dataset.compareMoney : '';
          compareEl.hidden = !hasCompare;
        }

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
          if (card.hidden || !select?.value || !card.querySelector('[data-look-include]').checked) return [];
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
})();
