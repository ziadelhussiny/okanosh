import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const parseJsonc = (source) => JSON.parse(source.replace(/\/\*[\s\S]*?\*\//g, '').trim());

test('theme is branded as ziad theme and loads its global assets', async () => {
  const [schema, layout] = await Promise.all([
    read('config/settings_schema.json'),
    read('layout/theme.liquid'),
  ]);

  assert.match(schema, /"theme_name"\s*:\s*"ziad theme"/i);
  assert.match(layout, /ziad-theme\.css/);
  assert.match(layout, /ziad-theme\.js/);
});

test('homepage uses a focused ziad editorial commerce sequence', async () => {
  const source = await read('templates/index.json');
  const template = parseJsonc(source);
  const types = template.order.map((id) => template.sections[id].type);

  assert.equal(types[0], 'ziad-hero');
  assert.deepEqual([...template.order].sort(), Object.keys(template.sections).sort());
  for (const required of ['ziad-collections', 'ziad-product-edit', 'ziad-community', 'newsletter']) {
    assert.ok(types.includes(required), `Missing homepage section: ${required}`);
  }
  assert.ok(types.indexOf('ziad-community') < types.indexOf('newsletter'));
});

test('optional premium sections remain editable in the theme library', async () => {
  const [valueStrip, shopTheLook] = await Promise.all([
    read('sections/ziad-value-strip.liquid'),
    read('sections/ziad-shop-the-look.liquid'),
  ]);

  assert.match(valueStrip, /section\.blocks/);
  assert.match(valueStrip, /"max_blocks"\s*:\s*4/);
  assert.match(shopTheLook, /block\.settings\.product/);
  assert.match(shopTheLook, /render 'price'/);
  assert.match(shopTheLook, /"type"\s*:\s*"product"/);
  assert.match(shopTheLook, /has_only_default_variant/);
  assert.match(shopTheLook, /Choose your size/);
});

test('hero supports responsive image and video media', async () => {
  const [hero, media] = await Promise.all([
    read('sections/ziad-hero.liquid'),
    read('snippets/ziad-hero-media.liquid'),
  ]);

  for (const setting of [
    'desktop_media_type',
    'desktop_image',
    'desktop_video',
    'mobile_media_type',
    'mobile_image',
    'mobile_video',
  ]) {
    assert.match(hero, new RegExp(`"id"\\s*:\\s*"${setting}"`));
  }

  for (const viewport of ['desktop', 'mobile']) {
    assert.match(hero, new RegExp(`viewport: '${viewport}',\\s+media_type: section\\.settings\\.${viewport}_media_type`));
  }
  assert.match(media, /<video data-hero-src=/);
  assert.match(media, /image_url/);
});

test('product page includes a per-product size chart block', async () => {
  const [mainProduct, snippet, productTemplate] = await Promise.all([
    read('sections/main-product.liquid'),
    read('snippets/ziad-size-chart.liquid'),
    read('templates/product.json'),
  ]);

  assert.match(mainProduct, /when 'size_chart'/);
  assert.match(mainProduct, /render 'ziad-size-chart'/);
  assert.match(mainProduct, /"type"\s*:\s*"size_chart"/);
  assert.match(snippet, /product\.metafields\.custom\.size_chart/);
  assert.match(snippet, /product\.metafields\.custom\.size/);
  assert.match(snippet, /<dialog/);
  assert.match(productTemplate, /"type"\s*:\s*"size_chart"/);
});

test('global palette exposes all four Rose Terracotta tokens', async () => {
  const css = await read('assets/ziad-theme.css');

  for (const color of ['#F8F3EF', '#352A25', '#BC7969', '#E5CBC3']) {
    assert.ok(css.toUpperCase().includes(color), `missing ${color}`);
  }
});

test('product purchase experience includes assurance and sticky add to cart', async () => {
  const [mainProduct, stickyBar, productTemplate, script] = await Promise.all([
    read('sections/main-product.liquid'),
    read('snippets/ziad-sticky-purchase.liquid'),
    read('templates/product.json'),
    read('assets/ziad-theme.js'),
  ]);

  assert.match(mainProduct, /when 'purchase_assurance'/);
  assert.match(mainProduct, /render 'ziad-sticky-purchase'/);
  assert.match(productTemplate, /"type"\s*:\s*"purchase_assurance"/);
  assert.match(stickyBar, /data-ziad-sticky-purchase/);
  assert.match(stickyBar, /data-target-form/);
  assert.match(script, /ZiadStickyPurchase/);
});

test('cart drawer communicates progress to complimentary shipping', async () => {
  const drawer = await read('snippets/cart-drawer.liquid');

  assert.match(drawer, /ziad-shipping-progress/);
  assert.match(await read('sections/main-cart-footer.liquid'), /render 'ziad-shipping-progress'/);
  const progress = await read('snippets/ziad-shipping-progress.liquid');
  assert.match(progress, /300000/);
  assert.match(progress, /role="progressbar"/);
});

test('wishlist works across product cards, product pages and the header drawer', async () => {
  const [layout, header, card, mainProduct, productTemplate, drawer, script] = await Promise.all([
    read('layout/theme.liquid'),
    read('sections/header.liquid'),
    read('snippets/card-product.liquid'),
    read('sections/main-product.liquid'),
    read('templates/product.json'),
    read('snippets/ziad-wishlist-drawer.liquid'),
    read('assets/ziad-theme.js'),
  ]);

  assert.match(layout, /render 'ziad-wishlist-drawer'/);
  assert.match(header, /data-ziad-wishlist-open/);
  assert.match(header, /data-ziad-wishlist-count/);
  assert.match(card, /render 'ziad-wishlist-button'/);
  assert.match(mainProduct, /when 'wishlist'/);
  assert.match(productTemplate, /"type"\s*:\s*"wishlist"/);
  assert.match(drawer, /<dialog/);
  assert.match(drawer, /data-ziad-wishlist-items/);
  assert.match(script, /localStorage/);
  assert.match(script, /ZiadWishlistButton/);
  assert.match(script, /ZiadWishlistDrawer/);
});

test('product pages include a private on-device recently viewed rail', async () => {
  const [section, productTemplate, script] = await Promise.all([
    read('sections/ziad-recently-viewed.liquid'),
    read('templates/product.json'),
    read('assets/ziad-theme.js'),
  ]);

  const template = parseJsonc(productTemplate);
  assert.equal(template.sections['recently-viewed'].type, 'ziad-recently-viewed');
  assert.ok(template.order.includes('recently-viewed'));
  assert.match(section, /data-current-handle/);
  assert.match(section, /data-ziad-recently-viewed-list/);
  assert.match(script, /ziad:recently-viewed:v1/);
  assert.match(script, /ZiadRecentlyViewed/);
  assert.match(script, /replaceChildren/);
});

test('footer has resilient shop and customer-care navigation fallbacks', async () => {
  const [footer, footerGroup] = await Promise.all([
    read('sections/footer.liquid'),
    read('sections/footer-group.json'),
  ]);

  assert.match(footer, /Start a Return or Exchange/);
  assert.match(footer, /shop\.refund_policy\.url/);
  assert.match(footer, /shop\.shipping_policy\.url/);
  assert.match(footer, /shop\.privacy_policy\.url/);
  assert.match(footer, /shop\.terms_of_service\.url/);
  assert.match(footer, /New arrivals/i);
  assert.match(footerGroup, /Join the Okanosh List/);
});

test('theme ships a dedicated return and exchange request page', async () => {
  const [templateSource, form] = await Promise.all([
    read('templates/page.return-exchange.json'),
    read('sections/ziad-return-form.liquid'),
  ]);
  const template = parseJsonc(templateSource);

  assert.equal(template.sections.main.type, 'ziad-return-form');
  assert.match(form, /form 'contact'/);
  assert.match(form, /contact\[Order number\]/);
  assert.match(form, /contact\[Requested action\]/);
  assert.match(form, /contact\[Products\]/);
  assert.match(form, /contact\[Reason\]/);
  assert.match(form, /posted_successfully/);
});

test('Dawn color schemes are not overridden by the custom global stylesheet', async () => {
  const css = await read('assets/ziad-theme.css');

  assert.doesNotMatch(css, /body\s*,\s*\.gradient\s*\{/);
  assert.match(css, /\.zt-section\s*\{[^}]*background:\s*rgb\(var\(--color-background\)\)/s);
  assert.match(css, /\.zt-section\s*\{[^}]*color:\s*rgb\(var\(--color-foreground\)\)/s);
});

test('theme settings use an editorial display font with a readable retail UI font', async () => {
  const settings = parseJsonc(await read('config/settings_data.json'));
  const current = settings.current;

  assert.equal(current.type_header_font, 'aleo_n4');
  assert.equal(current.type_body_font, 'assistant_n4');
  assert.equal(current.page_width, 1600);
  assert.equal(current.cart_type, 'drawer');
  assert.equal(current.animations_reveal_on_scroll, false);
});

test('custom commerce elements participate in normal block layout', async () => {
  const css = await read('assets/ziad-theme.css');

  assert.match(css, /ziad-product-view\s*,[\s\S]*ziad-recently-viewed[\s\S]*display:\s*block/);
});

test('model and product view toggle visibly swaps primary and secondary product media', async () => {
  const css = await read('assets/ziad-theme.css');

  assert.match(css, /zt-product-edit__grid--product[^{]*img:first-child[^{]*\{[^}]*opacity:\s*0/s);
  assert.match(css, /zt-product-edit__grid--product[^{]*img:nth-child\(2\)[^{]*\{[^}]*opacity:\s*1/s);
});

test('responsive hero falls back to an image when selected video media is unavailable', async () => {
  const [hero, media] = await Promise.all([
    read('sections/ziad-hero.liquid'),
    read('snippets/ziad-hero-media.liquid'),
  ]);

  assert.match(hero, /fallback_image: section\.settings\.desktop_image/);
  assert.match(media, /assign display_image = image \| default: fallback_image/);
  assert.match(media, /if source_url != blank -%}\s*<video[^>]+><\/video>\s*{%- elsif display_image != blank/);
});

test('mobile hero media has a bounded viewport-aware height', async () => {
  const css = await read('assets/ziad-theme.css');

  assert.match(css, /\.zt-hero__mobile-media\s*\{[^}]*height:\s*clamp\([^;]+svh[^;]+\)/s);
  assert.match(css, /\.zt-hero__mobile-media\s*\{[^}]*min-height:\s*0/s);
});

test('editorial product page shows the outfit and product details before related pieces', async () => {
  const template = parseJsonc(await read('templates/product.json'));
  const sectionTypes = template.order.map((id) => template.sections[id].type);
  assert.equal(template.sections.main.settings.editorial_layout, true);
  assert.deepEqual(sectionTypes.slice(0, 4), ['main-product', 'ziad-complete-look', 'ziad-product-details', 'related-products']);
});

test('complete look section has smart matching settings', async () => {
  const source = await read('sections/ziad-complete-look.liquid');
  const match = source.match(/{% schema %}([\s\S]*?){% endschema %}/);
  const parsed = JSON.parse(match[1]);
  const settingIds = parsed.settings.map((s) => s.id);
  assert.ok(settingIds.includes('match_by_color'), 'Missing match_by_color setting');
  assert.ok(settingIds.includes('size_sync'), 'Missing size_sync setting');
  assert.ok(settingIds.includes('show_stock'), 'Missing show_stock setting');
  assert.ok(settingIds.includes('bundle_discount'), 'Missing bundle_discount setting');
  const matchByColor = parsed.settings.find((s) => s.id === 'match_by_color');
  assert.equal(matchByColor.default, true, 'match_by_color should default to true');
  const sizeSync = parsed.settings.find((s) => s.id === 'size_sync');
  assert.equal(sizeSync.default, true, 'size_sync should default to true');
});

test('complete look puts variant data inside its selector and provides an enhancement mount', async () => {
  const source = await read('snippets/ziad-complete-look-piece.liquid');
  assert.match(source, /capture available_variants[\s\S]*?<option[\s\S]*?data-colour=[\s\S]*?data-size=[\s\S]*?endcapture/);
  assert.match(source, /<select[^>]*data-look-select[^>]*>[\s\S]*?\{\{ available_variants \}\}[\s\S]*?<\/select>/);
  assert.match(source, /data-look-controls/);
  assert.match(source, /data-stock=/);
  assert.match(source, /data-swatch=/);
});

test('complete look CSS has responsive breakpoints', async () => {
  const css = await read('assets/ziad-complete-look.css');
  assert.match(css, /@media \(max-width: 989px\)/, 'Missing tablet breakpoint');
  assert.match(css, /@media \(max-width: 549px\)/, 'Missing mobile breakpoint');
  assert.match(css, /\.zt-outfit-piece__swatch/, 'Missing swatch styles');
  assert.match(css, /\.zt-outfit-piece__controls button/, 'Missing choice button styles');
  assert.match(css, /\.zt-outfit__offer/, 'Missing offer styles');
});

test('outfit chooser buttons identify their garment panels and the selection board has its own region', async () => {
  const [board, piece] = await Promise.all([
    read('snippets/ziad-complete-look.liquid'),
    read('snippets/ziad-complete-look-piece.liquid'),
  ]);
  assert.match(board, /aria-controls="LookPiece-\{\{ section.id \}\}-\{\{ piece.id \}\}"/);
  assert.match(piece, /id="LookPiece-\{\{ section_id \}\}-\{\{ piece.id \}\}"/);
  assert.match(board, /<aside[^>]*aria-labelledby="OutfitBoardTitle-/);
  assert.match(board, /data-look-board-items/);
});

test('automatic outfit suggestions use garment pairings after per-product recommendations', async () => {
  const [section, board, pairings] = await Promise.all([
    read('sections/ziad-complete-look.liquid'),
    read('snippets/ziad-complete-look.liquid'),
    read('snippets/ziad-look-pair-collections.liquid'),
  ]);
  assert.match(section, /product\.metafields\.custom\.complete_the_look\.value[\s\S]*?if recommendations\.performed[\s\S]*?recommendations\.products[\s\S]*?render 'ziad-look-pair-collections'/);
  assert.match(pairings, /handles contains 'dresses'[\s\S]*?assign pairings = 'cardigans,jackets'/);
  assert.match(pairings, /handles contains 'pants'[\s\S]*?assign pairings = 'knitwear,shirts,jackets,blouses,cardigans'/);
  assert.match(board, /render 'ziad-look-colour-score'/);
});

test('editorial product page includes eyebrow, spec strip, gallery mode bar, and numbered jump index', async () => {
  const [mainProduct, gallery, mediaJs, details] = await Promise.all([
    read('sections/main-product.liquid'),
    read('snippets/product-media-gallery.liquid'),
    read('assets/media-gallery.js'),
    read('sections/ziad-product-details.liquid'),
  ]);

  assert.match(mainProduct, /class="zt-pdp-eyebrow/);
  assert.match(mainProduct, /class="zt-pdp-specs/);
  assert.match(mainProduct, /class="zt-pdp-index__num"/);
  assert.match(gallery, /data-editorial-gallery-bar/);
  assert.match(gallery, /data-gallery-mode="model"/);
  assert.match(gallery, /data-gallery-mode="detail"/);
  assert.match(mediaJs, /initEditorialBar/);
  assert.match(details, /zt-piece-details__highlights/);
});

test('build the look displays all pairing cards in a grid with segmented model/garment toggle', async () => {
  const [board, piece, css, js] = await Promise.all([
    read('snippets/ziad-complete-look.liquid'),
    read('snippets/ziad-complete-look-piece.liquid'),
    read('assets/ziad-complete-look.css'),
    read('assets/ziad-complete-look.js'),
  ]);

  assert.match(board, /zt-outfit__eyebrow/);
  assert.match(board, /zt-outfit__view-opt--primary/);
  assert.match(board, /zt-outfit__view-opt--alt/);
  assert.match(piece, /zt-outfit-piece__badge/);
  assert.match(css, /\.zt-outfit__cards\s*\{[^}]*grid-template-columns:/s);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(js, /piece\.card\.hidden\s*=\s*!chosenSet\.has\(piece\)/);
});

test('sticky purchase bar hides when footer enters viewport and editorial motion respects reduced motion', async () => {
  const [js, css] = await Promise.all([
    read('assets/ziad-theme.js'),
    read('assets/ziad-theme.css'),
  ]);

  assert.match(js, /observeFooter/);
  assert.match(js, /syncVisibility/);
  assert.match(js, /zt-reveal/);
  assert.match(css, /\.zt-reveal\.is-revealed/);
});

test('collection and about pages use editorial layout and navigation', async () => {
  const [collectionBanner, collectionTemplate, aboutSection, aboutTemplate] = await Promise.all([
    read('sections/main-collection-banner.liquid'),
    read('templates/collection.json'),
    read('sections/ziad-about-editorial.liquid'),
    read('templates/page.aboutus.json'),
  ]);

  const parsedCollection = parseJsonc(collectionTemplate);
  const parsedAbout = parseJsonc(aboutTemplate);
  assert.match(collectionBanner, /zt-collection-eyebrow/);
  assert.match(collectionBanner, /zt-collection-nav/);
  assert.equal(parsedCollection.sections['product-grid'].settings.quick_add, 'standard');
  assert.equal(parsedAbout.sections.story.type, 'ziad-about-editorial');
  assert.match(aboutSection, /zt-about__pillars/);
});

test('home includes interactive runway lookbook and manifesto, and collection grid has model/garment toggle', async () => {
  const [indexTemplate, runway, manifesto, colGrid, css] = await Promise.all([
    read('templates/index.json'),
    read('sections/ziad-runway.liquid'),
    read('sections/ziad-manifesto.liquid'),
    read('sections/main-collection-product-grid.liquid'),
    read('assets/ziad-theme.css'),
  ]);

  const parsedIndex = parseJsonc(indexTemplate);
  assert.ok(parsedIndex.order.includes('ziad_runway'));
  assert.ok(parsedIndex.order.includes('ziad_manifesto'));
  assert.match(runway, /customElements\.define\('ziad-runway'/);
  assert.match(manifesto, /data-manifesto-text/);
  assert.match(colGrid, /zt-collection-viewbar/);
  assert.match(css, /\.zt-collection--garment/);
});

test('smart complete the look excludes same-category items and sibling colourways', async () => {
  const [category, board, pairs, colBanner, css] = await Promise.all([
    read('snippets/ziad-look-category.liquid'),
    read('snippets/ziad-complete-look.liquid'),
    read('snippets/ziad-look-pair-collections.liquid'),
    read('sections/main-collection-banner.liquid'),
    read('assets/ziad-theme.css'),
  ]);

  assert.match(category, /cat = 'bottoms'/);
  assert.match(category, /cat = 'tops'/);
  assert.match(category, /cat = 'outerwear'/);
  assert.match(board, /ziad-look-category/);
  assert.match(board, /allowed_cats contains (cand_cat_key|cat_key)/);
  assert.match(board, /seen_cores contains (core_token|cand_core_token)/);
  assert.match(board, /used_cats contains (cat_key|cand_cat_key)/);
  assert.match(board, /anchor_season/);
  assert.doesNotMatch(board, /\|\s*slice:/);
  assert.doesNotMatch(board, /\|\s*concat:\s*pool/);
  assert.doesNotMatch(pairs, /fw-27,new-arrivals,bestsellers,all/);
  assert.doesNotMatch(colBanner, /\{%-?\s*for\s+[^%]*\|/);
  assert.match(css, /grid-template-columns:\s*repeat\(12,\s*minmax\(0,\s*1fr\)\)/);
});

test('intelligent complete the look engine supports metafield hierarchy, weighted 0-100 scoring, modes, and debug settings', async () => {
  const [meta, section, board, piece, js] = await Promise.all([
    read('snippets/ziad-look-meta.liquid'),
    read('sections/ziad-complete-look.liquid'),
    read('snippets/ziad-complete-look.liquid'),
    read('snippets/ziad-complete-look-piece.liquid'),
    read('assets/ziad-complete-look.js'),
  ]);

  assert.match(meta, /custom\.look_category/);
  assert.match(meta, /custom\.look_set_id/);
  assert.match(meta, /structured_category/);
  assert.match(board, /data-anchor-meta=/);
  assert.match(board, /data-look-mode-tabs/);
  assert.match(board, /data-look-debug/);
  assert.match(piece, /data-look-meta=/);
  assert.match(piece, /data-look-compare/);
  assert.match(piece, /data-look-reason/);
  assert.match(js, /SHADE_ALIASES/);
  assert.match(js, /scoreColorHarmony/);
  assert.match(js, /scoreCandidate/);
  assert.match(js, /rankAndAssemble/);
  assert.match(section, /"id":\s*"recommendation_mode"/);
  assert.match(section, /"id":\s*"debug_mode"/);
  assert.match(section, /"id":\s*"color_priority"/);
});

test('Shopify-native GSAP cinematic layer supports Theme Editor lifecycle and reduced motion', async () => {
  const [layout, cinema, hero, runway, manifesto, about] = await Promise.all([
    read('layout/theme.liquid'),
    read('assets/ziad-cinema.js'),
    read('sections/ziad-hero.liquid'),
    read('sections/ziad-runway.liquid'),
    read('sections/ziad-manifesto.liquid'),
    read('sections/ziad-about-editorial.liquid'),
  ]);

  assert.match(layout, /gsap\.min\.js/);
  assert.match(layout, /ScrollTrigger\.min\.js/);
  assert.match(layout, /ziad-cinema\.js/);
  assert.match(cinema, /gsap\.context/);
  assert.match(cinema, /gsap\.matchMedia/);
  assert.match(cinema, /prefers-reduced-motion:\s*reduce/);
  assert.match(cinema, /shopify:section:load/);
  assert.match(cinema, /shopify:section:unload/);
  assert.match(cinema, /shopify:section:reorder/);
  assert.match(cinema, /shopify:block:select/);

  for (const sec of [hero, runway, manifesto, about]) {
    assert.match(sec, /"id":\s*"enable_cinema"/);
    assert.match(sec, /"id":\s*"motion_intensity"/);
  }
});
