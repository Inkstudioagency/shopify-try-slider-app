/*
  Product Slider behaviour (vanilla JavaScript, no libraries).

  We use a "custom element" (<product-slider>). The browser calls
  connectedCallback() automatically every time the element appears on
  the page, including when the merchant changes a setting in the Theme
  Editor (or the dashboard live preview) and the block is re-rendered.

  The actual sliding is done by the browser's native horizontal scroll
  (CSS scroll-snap). JavaScript only:
    1. scrolls the track when an arrow or a dot is clicked,
    2. disables arrows at the start / end (unless "infinite loop" is on),
    3. builds the pagination dots and highlights the current one,
    4. runs autoplay (if turned on).

  Options come from data attributes set in the Liquid file:
    data-autoplay="true|false"   data-autoplay-delay="5000" (ms)
    data-loop="true|false"       data-scroll-by="1" (0 = one full page)
*/

if (!customElements.get('product-slider')) {
  class ProductSlider extends HTMLElement {
    connectedCallback() {
      this.track = this.querySelector('[data-ps-track]');
      this.prevBtn = this.querySelector('[data-ps-prev]');
      this.nextBtn = this.querySelector('[data-ps-next]');
      this.dotsEl = this.querySelector('[data-ps-dots]');
      this.progressEl = this.querySelector('[data-ps-progress]');
      if (!this.track) return;

      this.loop = this.dataset.loop === 'true';
      this.scrollByCount = parseInt(this.dataset.scrollBy, 10) || 0;
      if (!this.dataset.scrollBy) this.scrollByCount = 1;

      this.onPrev = () => this.go(-1);
      this.onNext = () => this.go(1);
      this.onScroll = () => this.update();
      this.onResize = () => {
        this.buildDots();
        this.update();
      };
      this.pause = () => this.stopAutoplay();
      this.resume = () => this.startAutoplay();

      if (this.prevBtn) this.prevBtn.addEventListener('click', this.onPrev);
      if (this.nextBtn) this.nextBtn.addEventListener('click', this.onNext);
      this.track.addEventListener('scroll', this.onScroll, { passive: true });
      window.addEventListener('resize', this.onResize);

      // Autoplay: pause while the shopper is interacting with the slider.
      this.addEventListener('mouseenter', this.pause);
      this.addEventListener('mouseleave', this.resume);
      this.addEventListener('focusin', this.pause);
      this.addEventListener('focusout', this.resume);
      this.track.addEventListener('touchstart', this.pause, { passive: true });

      this.buildDots();
      this.update();
      this.startAutoplay();
    }

    disconnectedCallback() {
      // Clean up when the element is removed (e.g. in the Theme Editor).
      this.stopAutoplay();
      window.removeEventListener('resize', this.onResize);
    }

    // Width of one slide + the gap between slides.
    slideStep() {
      const slide = this.track.querySelector('.ps__slide');
      if (!slide) return this.track.clientWidth;
      const gap = parseFloat(getComputedStyle(this.track).columnGap) || 0;
      return slide.getBoundingClientRect().width + gap;
    }

    // How many slides are fully visible right now.
    perView() {
      const step = this.slideStep();
      const gap = parseFloat(getComputedStyle(this.track).columnGap) || 0;
      return Math.max(1, Math.round((this.track.clientWidth + gap) / step));
    }

    // Distance of one "move" (1 slide, N slides or one full page).
    moveStep() {
      const count = this.scrollByCount > 0 ? this.scrollByCount : this.perView();
      return this.slideStep() * count;
    }

    maxScroll() {
      return Math.max(0, this.track.scrollWidth - this.track.clientWidth);
    }

    atStart() {
      return this.track.scrollLeft <= 1;
    }

    atEnd() {
      // Track padding (used by "Card with shadow") can stop scroll-snap a few
      // pixels before the real maximum, so allow for it.
      const cs = getComputedStyle(this.track);
      const slack = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      return this.track.scrollLeft >= this.maxScroll() - 1 - slack;
    }

    // direction: -1 = previous, 1 = next
    go(direction) {
      if (this.loop && direction > 0 && this.atEnd()) {
        this.track.scrollTo({ left: 0, behavior: 'smooth' });
      } else if (this.loop && direction < 0 && this.atStart()) {
        this.track.scrollTo({ left: this.maxScroll(), behavior: 'smooth' });
      } else {
        this.track.scrollBy({ left: direction * this.moveStep(), behavior: 'smooth' });
      }
    }

    update() {
      const scrollable = this.maxScroll() > 1;
      if (this.prevBtn && this.nextBtn) {
        this.prevBtn.disabled = !scrollable || (!this.loop && this.atStart());
        this.nextBtn.disabled = !scrollable || (!this.loop && this.atEnd());
      }
      // Progress bar: the thumb shows which part of the row is visible
      if (this.progressEl) {
        this.progressEl.hidden = !scrollable;
        const thumb = this.progressEl.firstElementChild;
        if (thumb && scrollable) {
          const total = this.track.scrollWidth;
          const width = (this.track.clientWidth / total) * 100;
          const left = this.atEnd() ? 100 - width : (this.track.scrollLeft / total) * 100;
          thumb.style.width = width + '%';
          thumb.style.transform = 'translateX(' + (left / width) * 100 + '%)';
        }
      }
      if (this.dots && this.dots.length) {
        const page = this.atEnd()
          ? this.dots.length - 1
          : Math.round(this.track.scrollLeft / this.moveStep());
        this.dots.forEach((dot, i) => dot.setAttribute('aria-current', String(i === page)));
      }
    }

    buildDots() {
      if (!this.dotsEl) return;
      const max = this.maxScroll();
      const step = this.moveStep();
      const pages = max > 1 ? Math.ceil((max - 1) / step) + 1 : 1;
      if (this.dots && this.dots.length === pages) return;

      this.dotsEl.innerHTML = '';
      this.dots = [];
      this.dotsEl.hidden = pages <= 1;
      for (let i = 0; i < pages; i++) {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'ps__dot';
        dot.setAttribute('aria-label', 'Go to slide group ' + (i + 1) + ' of ' + pages);
        dot.addEventListener('click', () => {
          this.track.scrollTo({ left: Math.min(i * this.moveStep(), this.maxScroll()), behavior: 'smooth' });
        });
        this.dotsEl.appendChild(dot);
        this.dots.push(dot);
      }
    }

    startAutoplay() {
      if (this.dataset.autoplay !== 'true') return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      this.stopAutoplay();
      const delay = parseInt(this.dataset.autoplayDelay, 10) || 5000;
      this.timer = setInterval(() => {
        // At the end? Jump back to the first product. Otherwise go next.
        if (this.atEnd()) {
          this.track.scrollTo({ left: 0, behavior: 'smooth' });
        } else {
          this.track.scrollBy({ left: this.moveStep(), behavior: 'smooth' });
        }
      }, delay);
    }

    stopAutoplay() {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  customElements.define('product-slider', ProductSlider);
}
