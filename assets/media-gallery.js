if (!customElements.get('media-gallery')) {
  customElements.define(
    'media-gallery',
    class MediaGallery extends HTMLElement {
      constructor() {
        super();
        this.elements = {
          liveRegion: this.querySelector('[id^="GalleryStatus"]'),
          viewer: this.querySelector('[id^="GalleryViewer"]'),
          thumbnails: this.querySelector('[id^="GalleryThumbnails"]'),
        };
        this.mql = window.matchMedia('(min-width: 750px)');
        if (!this.elements.thumbnails) return;

        this.elements.viewer.addEventListener('slideChanged', debounce(this.onSlideChanged.bind(this), 500));
        this.elements.thumbnails.querySelectorAll('[data-target]').forEach((mediaToSwitch) => {
          mediaToSwitch
            .querySelector('button')
            .addEventListener('click', this.setActiveMedia.bind(this, mediaToSwitch.dataset.target, false));
        });
        if (this.dataset.desktopLayout.includes('thumbnail') && this.mql.matches) this.removeListSemantic();
        this.initEditorialBar();
      }

      initEditorialBar() {
        this.galleryBar = this.querySelector('[data-editorial-gallery-bar]');
        if (!this.galleryBar) return;
        this.counterEl = this.galleryBar.querySelector('[data-gallery-counter]');
        this.modeButtons = [...this.galleryBar.querySelectorAll('[data-gallery-mode]')];
        this.thumbItems = [...this.elements.thumbnails.querySelectorAll('[data-target]')];
        this.modeButtons.forEach((button) => {
          button.addEventListener('click', () => {
            const index = button.dataset.galleryMode === 'detail' ? 1 : 0;
            const target = this.thumbItems[index] || this.thumbItems[0];
            if (target) this.setActiveMedia(target.dataset.target, false);
          });
        });
      }

      onSlideChanged(event) {
        const thumbnail = this.elements.thumbnails.querySelector(
          `[data-target="${event.detail.currentElement.dataset.mediaId}"]`
        );
        this.setActiveThumbnail(thumbnail);
      }

      setActiveMedia(mediaId, prepend) {
        const activeMedia =
          this.elements.viewer.querySelector(`[data-media-id="${mediaId}"]`) ||
          this.elements.viewer.querySelector('[data-media-id]');
        if (!activeMedia) {
          return;
        }
        const activeThumbnail = this.elements.thumbnails?.querySelector(`[data-target="${activeMedia.dataset.mediaId}"]`);
        this.elements.viewer.querySelectorAll('[data-media-id]').forEach((element) => {
          element.classList.remove('is-active');
        });
        activeMedia?.classList?.add('is-active');

        if (prepend) {
          activeMedia.parentElement.firstChild !== activeMedia && activeMedia.parentElement.prepend(activeMedia);

          if (activeThumbnail && activeThumbnail.parentElement.firstChild !== activeThumbnail) {
            activeThumbnail.parentElement.prepend(activeThumbnail);
          }

          if (this.elements.viewer.slider) this.elements.viewer.resetPages();
        }

        if (window.gsap && !window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
          window.gsap.fromTo(
            activeMedia,
            { clipPath: 'inset(0 0 8% 0)', opacity: 0.72 },
            { clipPath: 'inset(0 0 0% 0)', opacity: 1, duration: 0.45, ease: 'power3.out', clearProps: 'clipPath,opacity' }
          );
        }

        this.preventStickyHeader();
        window.setTimeout(() => {
          if (!this.mql.matches || this.elements.thumbnails) {
            activeMedia.parentElement.scrollTo({ left: activeMedia.offsetLeft });
          }
          const activeMediaRect = activeMedia.getBoundingClientRect();
          // Don't scroll if the image is already in view
          if (activeMediaRect.top > -0.5) return;
          const top = activeMediaRect.top + window.scrollY;
          window.scrollTo({ top: top, behavior: 'smooth' });
        });
        this.playActiveMedia(activeMedia);

        if (!activeThumbnail) return;
        this.setActiveThumbnail(activeThumbnail);
        this.announceLiveRegion(activeMedia, activeThumbnail.dataset.mediaPosition);
      }

      setActiveThumbnail(thumbnail) {
        if (!this.elements.thumbnails || !thumbnail) return;

        this.elements.thumbnails
          .querySelectorAll('button')
          .forEach((element) => element.removeAttribute('aria-current'));
        thumbnail.querySelector('button').setAttribute('aria-current', true);
        if (this.galleryBar && this.thumbItems?.length) {
          const idx = Math.max(0, this.thumbItems.indexOf(thumbnail));
          if (this.counterEl) this.counterEl.textContent = `${idx + 1} / ${this.thumbItems.length}`;
          if (this.modeButtons?.length) {
            this.modeButtons.forEach((btn) => {
              const isDetail = btn.dataset.galleryMode === 'detail';
              btn.setAttribute('aria-pressed', String(isDetail ? idx > 0 : idx === 0));
            });
          }
        }
        if (this.hasAttribute('data-editorial-filmstrip') && window.matchMedia('(min-width: 990px)').matches) {
          const strip = this.elements.thumbnails.slider;
          if (strip) {
            const item = thumbnail.getBoundingClientRect();
            const viewport = strip.getBoundingClientRect();
            if (item.top < viewport.top) strip.scrollTop += item.top - viewport.top;
            else if (item.bottom > viewport.bottom) strip.scrollTop += item.bottom - viewport.bottom;
          }
          return;
        }
        if (this.elements.thumbnails.isSlideVisible(thumbnail, 10)) return;

        this.elements.thumbnails.slider.scrollTo({ left: thumbnail.offsetLeft });
      }

      announceLiveRegion(activeItem, position) {
        const image = activeItem.querySelector('.product__modal-opener--image img');
        if (!image) return;
        image.onload = () => {
          this.elements.liveRegion.setAttribute('aria-hidden', false);
          this.elements.liveRegion.innerHTML = window.accessibilityStrings.imageAvailable.replace('[index]', position);
          setTimeout(() => {
            this.elements.liveRegion.setAttribute('aria-hidden', true);
          }, 2000);
        };
        image.src = image.src;
      }

      playActiveMedia(activeItem) {
        window.pauseAllMedia();
        const deferredMedia = activeItem.querySelector('.deferred-media');
        if (deferredMedia) deferredMedia.loadContent(false);
      }

      preventStickyHeader() {
        this.stickyHeader = this.stickyHeader || document.querySelector('sticky-header');
        if (!this.stickyHeader) return;
        this.stickyHeader.dispatchEvent(new Event('preventHeaderReveal'));
      }

      removeListSemantic() {
        if (!this.elements.viewer.slider) return;
        this.elements.viewer.slider.setAttribute('role', 'presentation');
        this.elements.viewer.sliderItems.forEach((slide) => slide.setAttribute('role', 'presentation'));
      }
    }
  );
}
