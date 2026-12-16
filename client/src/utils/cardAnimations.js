const USER_CARD_SELECTORS = [
  '.vvh-page .vvh-card',
  '.vvh-page .vvh-editorial-service',
  '.vvh-page #how-it-works .col > .bg-white',
  '.vvh-page .wd-portfolio-hero',
  '.vvh-page .wd-mosaic-tile',
  '.vvh-page .vv-card',
  '.vv-public .vv-card',
  '.vv-portal-content .vv-card',
  '.vv-portal-content .vv-ceremony-card',
  '.vv-portal-content .user-decorator-event',
].join(', ');

const SKIP_ANCESTOR_SELECTOR = [
  '.adminkit-dashboard',
  '.vvh-hero-editorial',
  '.vvh-navbar',
  '.vvh-footer',
  '.vv-sidebar',
  '.vv-portal-topbar',
  '.vv-modal-dialog',
  '.vv-modal-backdrop',
  '.decoration-enquiry-modal',
].join(', ');

const ENTRANCE_DURATION_MS = 700;
const STAGGER_STEP_MS = 120;
const MAX_BATCH_STAGGER_ITEMS = 5;

function resolveCardDirection(el, sectionCounters) {
  const rect = el.getBoundingClientRect();
  const parent = el.parentElement;

  if (!parent) return 'up';

  // If the card sits alone inside a Bootstrap column wrapper, evaluate against the outer row/grid.
  const isSingleCardColumn =
    /\bcol(-|$)/.test(parent.className || '') && parent.children.length === 1;
  const layoutBox = isSingleCardColumn && parent.parentElement ? parent.parentElement : parent;
  const containerWidth = layoutBox.getBoundingClientRect().width;

  // Full-width cards or stacked mobile single-column cards fade upward subtly instead of sliding sideways.
  if (containerWidth > 0 && rect.width >= containerWidth * 0.82) {
    return 'up';
  }

  const index = sectionCounters.get(layoutBox) || 0;
  sectionCounters.set(layoutBox, index + 1);
  return index % 2 === 0 ? 'left' : 'right';
}

export function initCardScrollAnimations() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (prefersReducedMotion || typeof IntersectionObserver === 'undefined') {
    return () => {};
  }

  const observed = new WeakSet();
  const timers = new Set();
  const sectionCounters = new WeakMap();
  let scanScheduled = false;
  let failsafeTimer = null;

  const scheduleTimer = (fn, delay) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      fn();
    }, delay);
    timers.add(id);
    return id;
  };

  const triggerEntrance = (elements) => {
    if (!elements.length) return;

    window.requestAnimationFrame(() => {
      elements.forEach((el, idx) => {
        if (!el.isConnected || el.getAttribute('data-wd-reveal') !== 'ready') return;
        const delayMs = Math.min(idx, MAX_BATCH_STAGGER_ITEMS) * STAGGER_STEP_MS;
        el.style.setProperty('--wd-stagger', `${delayMs}ms`);
        el.setAttribute('data-wd-reveal', 'entering');

        scheduleTimer(() => {
          if (!el.isConnected) return;
          el.setAttribute('data-wd-reveal', 'visible');
          el.removeAttribute('data-wd-dir');
          el.style.removeProperty('--wd-stagger');
        }, ENTRANCE_DURATION_MS + delayMs + 60);
      });
    });
  };

  let observer = null;

  const revealVisibleFallback = () => {
    const viewportCutoff = window.innerHeight * 1.05;
    const stuckReady = Array.from(document.querySelectorAll("[data-wd-reveal='ready']"))
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.height > 0 && rect.top <= viewportCutoff && rect.bottom >= -40;
      })
      .sort((a, b) => {
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        const topDiff = ra.top - rb.top;
        return Math.abs(topDiff) > 16 ? topDiff : ra.left - rb.left;
      });

    if (stuckReady.length > 0) {
      stuckReady.forEach((el) => observer?.unobserve(el));
      triggerEntrance(stuckReady);
    }
  };

  try {
    observer = new IntersectionObserver(
      (entries) => {
        const incoming = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => {
            const topDiff = a.boundingClientRect.top - b.boundingClientRect.top;
            if (Math.abs(topDiff) > 16) return topDiff;
            return a.boundingClientRect.left - b.boundingClientRect.left;
          })
          .map((entry) => {
            observer.unobserve(entry.target);
            return entry.target;
          });

        triggerEntrance(incoming);
      },
      {
        threshold: 0.02,
        rootMargin: '0px 0px 24px 0px',
      }
    );
  } catch {
    return () => {};
  }

  const registerCards = () => {
    scanScheduled = false;
    const candidates = Array.from(document.querySelectorAll(USER_CARD_SELECTORS))
      .filter((el) => {
        if (observed.has(el) || el.hasAttribute('data-wd-reveal')) return false;
        if (el.closest(SKIP_ANCESTOR_SELECTOR)) return false;
        if (el.parentElement && el.parentElement.closest(USER_CARD_SELECTORS)) return false;
        return true;
      })
      .sort((a, b) => {
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        const topDiff = ra.top - rb.top;
        return Math.abs(topDiff) > 16 ? topDiff : ra.left - rb.left;
      });

    if (!candidates.length) return;

    candidates.forEach((el) => {
      observed.add(el);
      const direction = resolveCardDirection(el, sectionCounters);
      el.setAttribute('data-wd-dir', direction);
      el.setAttribute('data-wd-reveal', 'ready');
      observer.observe(el);
    });

    if (failsafeTimer) {
      window.clearTimeout(failsafeTimer);
      timers.delete(failsafeTimer);
    }
    failsafeTimer = scheduleTimer(revealVisibleFallback, 900);
  };

  const scheduleScan = () => {
    if (scanScheduled) return;
    scanScheduled = true;
    window.requestAnimationFrame(registerCards);
  };

  registerCards();

  const mutationObserver = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.addedNodes.length > 0) {
        scheduleScan();
        break;
      }
    }
  });

  if (document.body) {
    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  let scrollTimer = null;
  const handleScrollFailsafe = () => {
    if (scrollTimer) {
      window.clearTimeout(scrollTimer);
      timers.delete(scrollTimer);
    }
    scrollTimer = scheduleTimer(revealVisibleFallback, 450);
  };

  document.addEventListener('scroll', handleScrollFailsafe, { passive: true, capture: true });

  return () => {
    document.removeEventListener('scroll', handleScrollFailsafe, { capture: true });
    observer?.disconnect();
    mutationObserver.disconnect();
    timers.forEach((timerId) => window.clearTimeout(timerId));
    timers.clear();
  };
}
