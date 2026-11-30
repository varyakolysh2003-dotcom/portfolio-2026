import { setupPageReveal, setupVideoPlayback } from '../page-reveal.js';

// Only a visible container in the active tab may request encrypted media.
export function setupLazyMedia(root, mediaUrl) {
  const motion = matchMedia('(prefers-reduced-motion:reduce)');
  const mobile = matchMedia('(max-width:963px)');
  const containers = [...root.querySelectorAll('.bank-media')];
  setupVideoPlayback(root.querySelectorAll('video[data-src]'));
  const pending = new Map();
  const rerun = new Set();
  let disposed = false;
  let refreshFrame;
  const resolve = value => value.startsWith('tbank-media:')
    ? mediaUrl(value.slice('tbank-media:'.length))
    : Promise.resolve(new URL(value, import.meta.url).href);
  function visible(el) {
    const rect = el.getBoundingClientRect();
    return !document.hidden && !el.closest('[hidden]') && rect.width > 0 && rect.bottom > 0 && rect.top < innerHeight;
  }
  async function load(container) {
    if (disposed || !visible(container)) return;
    if (pending.has(container)) { rerun.add(container); return; }
    const request = (async () => {
      container.setAttribute('aria-busy', 'true');
      try {
        for (const img of container.querySelectorAll('img:not(.video-poster)')) {
          const source = [...(img.closest('picture')?.querySelectorAll('source') || [])]
            .find(source => !source.media || matchMedia(source.media).matches);
          const value = source?.dataset.srcset || img.dataset.src;
          if (!value || img.dataset.loaded === value) continue;
          const url = await resolve(value);
          if (disposed) return;
          img.loading = 'eager'; // IntersectionObserver already selected this visible image.
          img.src = url;
          await img.decode();
          if (disposed) return;
          if (img.src !== url) continue;
          img.dataset.loaded = value;
          setupPageReveal(container);
        }
        if (disposed) return;
        container.classList.add('spoiler--open');
        container.querySelector('.spoiler-preview')?.remove();
        container.querySelector('.spoiler-trigger')?.remove();
        container.removeAttribute('data-media-error');
      } catch {
        // Keep this asset's placeholder; an error must never relock the case.
        if (!disposed) container.dataset.mediaError = 'true';
      } finally {
        container.removeAttribute('aria-busy');
      }
    })();
    pending.set(container, request);
    await request;
    pending.delete(container);
    if (rerun.delete(container)) void load(container);
  }
  function refresh() {
    if (disposed) return;
    for (const container of containers) {
      if (visible(container)) void load(container);
    }
  }
  function scheduleRefresh() {
    if (disposed || refreshFrame !== undefined) return;
    refreshFrame = requestAnimationFrame(() => {
      refreshFrame = undefined;
      refresh();
    });
  }
  const observer = new IntersectionObserver(refresh);
  containers.forEach(container => observer.observe(container));
  // An observer can report edge contact while visible() still returns false.
  // Recheck on movement: threshold 0 need not fire again as the image enters.
  window.addEventListener('scroll', scheduleRefresh, { passive:true, capture:true });
  window.addEventListener('resize', scheduleRefresh);
  document.addEventListener('visibilitychange', refresh);
  motion.addEventListener('change', refresh);
  mobile.addEventListener('change', refresh);
  refresh();
  return {
    refresh,
    dispose() {
      disposed = true;
      observer.disconnect();
      cancelAnimationFrame(refreshFrame);
      window.removeEventListener('scroll', scheduleRefresh, true);
      window.removeEventListener('resize', scheduleRefresh);
      document.removeEventListener('visibilitychange', refresh);
      motion.removeEventListener('change', refresh);
      mobile.removeEventListener('change', refresh);
    },
  };
}
