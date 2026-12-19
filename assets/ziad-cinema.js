/* ==========================================================================
   OKANOSH — Native Shopify GSAP + ScrollTrigger Cinematic Choreography
   - Scoped per Shopify section via gsap.context()
   - Full Theme Editor lifecycle support (load, unload, reorder, block:select)
   - Respects prefers-reduced-motion, section [data-zt-cinema], & Section Rendering API
   ========================================================================== */
(() => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const sectionContexts = new WeakMap();

  const getIntensity = (el) => {
    const node = el?.dataset?.ztIntensity ? el : el?.querySelector?.('[data-zt-intensity]');
    const val = node?.dataset?.ztIntensity || 'cinematic';
    if (val === 'subtle') return 0.5;
    if (val === 'editorial') return 0.8;
    return 1;
  };

  const isCinemaDisabled = (el) => {
    if (el?.dataset?.ztCinema === 'false') return true;
    const child = el?.querySelector?.('[data-zt-cinema]');
    return child?.dataset?.ztCinema === 'false';
  };

  const destroySection = (sectionEl) => {
    if (!sectionEl) return;
    const entry = sectionContexts.get(sectionEl);
    if (entry) {
      entry.ctx?.revert();
      entry.mm?.revert();
      entry.mo?.disconnect();
      sectionContexts.delete(sectionEl);
    }
  };

  const prepareManifestoWords = (el) => {
    if (!el || el.querySelector('.zt-manifesto__word')) return;
    const words = el.textContent.trim().split(/\s+/).filter(Boolean);
    if (!words.length) return;
    const spans = words.map((word, idx) => {
      const span = document.createElement('span');
      span.className = 'zt-manifesto__word';
      span.textContent = idx < words.length - 1 ? `${word} ` : word;
      return span;
    });
    el.replaceChildren(...spans);
  };

  const initSection = (sectionEl) => {
    if (!sectionEl || typeof window.gsap === 'undefined') return;
    if (isCinemaDisabled(sectionEl)) return;

    destroySection(sectionEl);
    document.documentElement.classList.add('zt-cinema-active');

    const gsap = window.gsap;
    const ScrollTrigger = window.ScrollTrigger;
    if (ScrollTrigger && !gsap.core?.globals?.().ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
    }

    const mm = gsap.matchMedia();
    const ctx = gsap.context(() => {
      mm.add(
        {
          desktop: '(min-width: 990px) and (prefers-reduced-motion: no-preference)',
          mobile: '(max-width: 989px) and (prefers-reduced-motion: no-preference)',
          reduced: '(prefers-reduced-motion: reduce)',
        },
        (context) => {
          const { desktop, reduced } = context.conditions;
          if (reduced) return;

          const intensity = getIntensity(sectionEl);

          /* 1. HERO SCENE — Slit-to-full aperture + masked copy + scroll depth */
          const hero = sectionEl.querySelector('.zt-hero') || (sectionEl.classList.contains('zt-hero') ? sectionEl : null);
          if (hero) {
            const frame = hero.querySelector('.zt-hero__frame');
            const media = hero.querySelector('.zt-hero__frame img, .zt-hero__frame video');
            const copyItems = hero.querySelectorAll('.zt-eyebrow, .zt-hero__heading, .zt-hero__text, .zt-hero__button');

            const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
            if (frame) {
              tl.from(frame, {
                clipPath: desktop ? 'inset(10% 4% 10% 4%)' : 'inset(6% 0 6% 0)',
                duration: 1.15,
                ease: 'power4.out',
                clearProps: 'clipPath',
              }, 0);
            }
            if (media) {
              tl.from(media, {
                scale: 1.1 * (0.95 + 0.05 * intensity),
                duration: 1.45,
                ease: 'power3.out',
                clearProps: 'transform',
              }, 0);
            }
            if (copyItems.length) {
              tl.from(copyItems, {
                y: 26 * intensity,
                clipPath: 'inset(0 0 100% 0)',
                duration: 0.85,
                stagger: 0.08,
                ease: 'power3.out',
                clearProps: 'transform,clipPath',
              }, 0.12);
            }

            if (ScrollTrigger && desktop) {
              if (media) {
                gsap.to(media, {
                  yPercent: 10 * intensity,
                  ease: 'none',
                  scrollTrigger: {
                    trigger: hero,
                    start: 'top top',
                    end: 'bottom top',
                    scrub: true,
                  },
                });
              }
              const copyPanel = hero.querySelector('.zt-hero__content');
              if (copyPanel) {
                gsap.to(copyPanel, {
                  yPercent: -5 * intensity,
                  ease: 'none',
                  scrollTrigger: {
                    trigger: hero,
                    start: 'top top',
                    end: 'bottom top',
                    scrub: true,
                  },
                });
              }
            }
          }

          /* 1B. HOME MESSAGE MARQUEE — Scroll-linked drift on outer wrapper */
          const marqueeWrap = sectionEl.querySelector('.zt-marquee');
          if (marqueeWrap && ScrollTrigger && desktop) {
            gsap.to(marqueeWrap, {
              x: -18 * intensity,
              ease: 'none',
              scrollTrigger: {
                trigger: marqueeWrap,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.5,
              },
            });
          }

          /* 2. COLLECTIONS BENTO — Curtain reveal + counter-parallax depth */
          const collections = sectionEl.querySelector('.zt-collections');
          if (collections) {
            const cards = collections.querySelectorAll('.zt-collections__item, .zt-collection-card');
            if (cards.length && ScrollTrigger) {
              gsap.from(cards, {
                clipPath: 'inset(14% 0 0 0)',
                y: 24 * intensity,
                duration: 0.85,
                stagger: 0.07,
                ease: 'power3.out',
                clearProps: 'transform,clipPath',
                scrollTrigger: {
                  trigger: collections,
                  start: 'top 82%',
                  once: true,
                },
              });

              if (desktop) {
                cards.forEach((card, idx) => {
                  const dir = idx % 2 === 0 ? -12 : 12;
                  gsap.to(card, {
                    y: dir * intensity,
                    ease: 'none',
                    scrollTrigger: {
                      trigger: collections,
                      start: 'top bottom',
                      end: 'bottom top',
                      scrub: 0.6,
                    },
                  });
                });
              }
            }
          }

          /* 3. FW27 PRODUCT EDIT — Masked editorial header + staggered garment curtain */
          const productEdit = sectionEl.querySelector('.fw-edit');
          if (productEdit && ScrollTrigger) {
            const headEls = productEdit.querySelectorAll('.edit-kicker, .edit-title, .edit-head__aside');
            if (headEls.length) {
              gsap.from(headEls, {
                y: 22 * intensity,
                opacity: 0,
                duration: 0.75,
                stagger: 0.08,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
                scrollTrigger: {
                  trigger: productEdit,
                  start: 'top 84%',
                  once: true,
                },
              });
            }
            const editCards = productEdit.querySelectorAll('.zt-product-edit__item');
            if (editCards.length) {
              gsap.from(editCards, {
                clipPath: 'inset(0 0 12% 0)',
                y: 20 * intensity,
                duration: 0.75,
                stagger: 0.08,
                ease: 'power3.out',
                clearProps: 'transform,clipPath',
                scrollTrigger: {
                  trigger: editCards[0],
                  start: 'top 86%',
                  once: true,
                },
              });
            }
          }

          /* 4. RUNWAY LOOKBOOK — Layered depth stage + rail entrance */
          const runway = sectionEl.querySelector('.zt-runway');
          if (runway && ScrollTrigger) {
            const looks = runway.querySelectorAll('.zt-runway__look');
            const rail = runway.querySelector('.zt-runway__rail');
            if (looks.length) {
              gsap.from(looks, {
                scale: 0.94,
                y: 26 * intensity,
                duration: 0.85,
                stagger: 0.07,
                ease: 'power3.out',
                clearProps: 'transform',
                scrollTrigger: {
                  trigger: runway,
                  start: 'top 82%',
                  once: true,
                },
              });
            }
            if (rail) {
              gsap.from(rail, {
                x: desktop ? 24 * intensity : 0,
                y: desktop ? 0 : 18 * intensity,
                opacity: 0,
                duration: 0.8,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
                scrollTrigger: {
                  trigger: runway,
                  start: 'top 80%',
                  once: true,
                },
              });
            }
          }

          /* 5. MANIFESTO — ScrollTrigger scrubbed word-by-word illumination */
          const manifesto = sectionEl.querySelector('[data-zt-manifesto]');
          if (manifesto && ScrollTrigger) {
            const textEl = manifesto.querySelector('[data-manifesto-text]');
            prepareManifestoWords(textEl);
            const words = manifesto.querySelectorAll('.zt-manifesto__word');
            if (words.length) {
              gsap.set(words, { color: 'rgba(248, 243, 239, 0.26)' });
              gsap.to(words, {
                color: '#f8f3ef',
                stagger: 0.05,
                ease: 'none',
                scrollTrigger: {
                  trigger: manifesto,
                  start: 'top 76%',
                  end: 'bottom 58%',
                  scrub: 0.45,
                },
              });
            }
          }

          /* 6. COMMUNITY / HOUSE GUIDE — Clean editorial entrance */
          const community = sectionEl.querySelector('.zt-community');
          if (community && ScrollTrigger) {
            const items = community.querySelectorAll('.zt-community__guide a, .zt-review');
            if (items.length) {
              gsap.from(items, {
                y: 20 * intensity,
                opacity: 0,
                duration: 0.65,
                stagger: 0.08,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
                scrollTrigger: {
                  trigger: community,
                  start: 'top 86%',
                  once: true,
                },
              });
            }
          }

          /* 7. PRODUCT DETAILS & ABOUT EDITORIAL — Documentary spread + parallax */
          const detailsMedia = sectionEl.querySelector('.zt-piece-details__media, .zt-about__media');
          if (detailsMedia && ScrollTrigger) {
            gsap.from(detailsMedia, {
              clipPath: 'inset(14% 0 0 0)',
              duration: 0.9,
              ease: 'power3.out',
              clearProps: 'clipPath',
              scrollTrigger: {
                trigger: detailsMedia,
                start: 'top 84%',
                once: true,
              },
            });
            const innerImg = detailsMedia.querySelector('img');
            if (innerImg && desktop) {
              gsap.fromTo(
                innerImg,
                { yPercent: -5 * intensity, scale: 1.06 },
                {
                  yPercent: 5 * intensity,
                  scale: 1.06,
                  ease: 'none',
                  scrollTrigger: {
                    trigger: detailsMedia,
                    start: 'top bottom',
                    end: 'bottom top',
                    scrub: true,
                  },
                }
              );
            }
          }

          const pillars = sectionEl.querySelectorAll('.zt-about__pillar');
          if (pillars.length && ScrollTrigger) {
            gsap.from(pillars, {
              y: 22 * intensity,
              opacity: 0,
              duration: 0.7,
              stagger: 0.1,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: pillars[0],
                start: 'top 86%',
                once: true,
              },
            });
          }

          /* 8. COMPLETE THE LOOK — Coordinated outfit grid reveal */
          const outfit = sectionEl.querySelector('.zt-outfit');
          if (outfit && ScrollTrigger) {
            const pieces = outfit.querySelectorAll('.zt-outfit-piece');
            if (pieces.length) {
              gsap.from(pieces, {
                y: 20 * intensity,
                opacity: 0,
                duration: 0.65,
                stagger: 0.06,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
                scrollTrigger: {
                  trigger: outfit,
                  start: 'top 84%',
                  once: true,
                },
              });
            }
          }

          /* 9. COLLECTION BANNER & PRODUCT GRID — Fast, non-blocking batch choreography */
          const collectionBanner = sectionEl.querySelector('.collection-hero');
          if (collectionBanner) {
            const bannerItems = collectionBanner.querySelectorAll('.zt-collection-eyebrow, .collection-hero__title, .collection-hero__description');
            if (bannerItems.length) {
              gsap.from(bannerItems, {
                y: 18 * intensity,
                opacity: 0,
                duration: 0.65,
                stagger: 0.07,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
              });
            }
          }

          const gridItems = sectionEl.querySelectorAll('.product-grid .grid__item');
          if (gridItems.length && ScrollTrigger) {
            ScrollTrigger.batch(gridItems, {
              start: 'top 90%',
              once: true,
              onEnter: (batch) => {
                gsap.from(batch, {
                  y: 18 * intensity,
                  opacity: 0,
                  duration: 0.5,
                  stagger: 0.04,
                  ease: 'power2.out',
                  clearProps: 'transform,opacity',
                });
              },
            });
          }

          /* 10. FOOTER — Architectural arch + wordmark closing scene */
          const footer = sectionEl.querySelector('.zf');
          if (footer && ScrollTrigger) {
            const arch = footer.querySelector('.zf-arch');
            const logo = footer.querySelector('.zf-logo');
            if (logo) {
              gsap.from(logo, {
                y: 16 * intensity,
                opacity: 0,
                duration: 0.7,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
                scrollTrigger: {
                  trigger: footer,
                  start: 'top 86%',
                  once: true,
                },
              });
            }
            if (arch && desktop) {
              gsap.fromTo(
                arch,
                { y: 24 * intensity },
                {
                  y: -16 * intensity,
                  ease: 'none',
                  scrollTrigger: {
                    trigger: footer,
                    start: 'top bottom',
                    end: 'bottom bottom',
                    scrub: true,
                  },
                }
              );
            }
          }
        }
      );
    }, sectionEl);

    let mo = null;
    const gridContainer = sectionEl.querySelector('#ProductGridContainer') || (sectionEl.id === 'ProductGridContainer' ? sectionEl : null);
    if (gridContainer && 'MutationObserver' in window) {
      let debounceTimer = 0;
      mo = new MutationObserver(() => {
        window.clearTimeout(debounceTimer);
        debounceTimer = window.setTimeout(() => {
          initSection(sectionEl);
          if (window.ScrollTrigger) window.ScrollTrigger.refresh();
        }, 60);
      });
      mo.observe(gridContainer, { childList: true });
    }

    sectionContexts.set(sectionEl, { ctx, mm, mo });
  };

  const initAllSections = () => {
    const sections = document.querySelectorAll('.shopify-section');
    if (sections.length) {
      sections.forEach((sec) => initSection(sec));
    } else {
      initSection(document.body);
    }
    if (window.ScrollTrigger) {
      window.ScrollTrigger.refresh();
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAllSections, { once: true });
  } else {
    initAllSections();
  }

  /* Shopify Theme Editor Lifecycle */
  document.addEventListener('shopify:section:load', (event) => {
    const sec = event.target?.closest?.('.shopify-section') || event.target;
    initSection(sec);
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  });

  document.addEventListener('shopify:section:unload', (event) => {
    const sec = event.target?.closest?.('.shopify-section') || event.target;
    destroySection(sec);
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  });

  document.addEventListener('shopify:section:reorder', () => {
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  });

  document.addEventListener('shopify:block:select', (event) => {
    const block = event.target;
    if (!block) return;
    if (window.gsap) {
      window.gsap.set(block, { clearProps: 'opacity,transform,clipPath' });
    }
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  });
})();
