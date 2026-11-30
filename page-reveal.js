const motion = matchMedia('(prefers-reduced-motion: reduce)');
const seen = new WeakSet();
const waiting = new Map();
const imageObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const show = waiting.get(entry.target);
    waiting.delete(entry.target);
    imageObserver.unobserve(entry.target);
    show?.();
  }
}) : null;
motion.addEventListener('change', () => {
  if (!motion.matches) return;
  for (const [image, show] of waiting) {
    imageObserver?.unobserve(image);
    show();
  }
  waiting.clear();
});

export function setupContainerReveal(containers) {
  for (const container of containers) {
    if (seen.has(container)) continue;
    seen.add(container);
    const show = () => {
      container.classList.add('media-ready');
      if (!motion.matches) {
        container.classList.add('media-entering');
        container.addEventListener('animationend', () => container.classList.remove('media-entering'), { once:true });
      }
    };
    // Lazy images must finish loading before decode() can reliably prepare them.
    const imagesReady = [...container.querySelectorAll('img')].map(async image => {
      if (!image.complete) {
        await new Promise(resolve => {
          image.addEventListener('load', resolve, { once:true });
          image.addEventListener('error', resolve, { once:true });
        });
      }
      if (image.naturalWidth) await image.decode();
    });
    Promise.allSettled(imagesReady).then(() => {
      const rect = container.getBoundingClientRect();
      if (!motion.matches && imageObserver && (rect.top >= innerHeight || rect.bottom <= 0)) {
        waiting.set(container, show);
        imageObserver.observe(container);
      } else {
        show();
      }
    });
  }
}

export function setupPageReveal(root = document) {
  for (const image of root.querySelectorAll('img:not(.video-poster):not([data-immediate])')) {
    if (seen.has(image)) continue;
    seen.add(image);
    const show = () => {
      image.classList.add('media-ready');
      if (!motion.matches && image.naturalWidth) {
        image.classList.add('media-entering');
        image.addEventListener('animationend', () => image.classList.remove('media-entering'), { once:true });
      }
    };
    const ready = async () => {
      try { await image.decode(); } catch { /* Show the browser fallback on failure. */ }
      // Case images can be fetched far ahead by native lazy loading. Keep
      // their fade for the moment they are actually visible to the reader.
      if (!motion.matches && imageObserver && image.closest('.gallery, .case-gallery, .bank-gallery, .plata-gallery')) {
        const rect = image.getBoundingClientRect();
        if (!image.getClientRects().length || rect.top >= innerHeight || rect.bottom <= 0) {
          waiting.set(image, show);
          imageObserver.observe(image);
          return;
        }
      }
      show();
    };
    if (image.complete) ready();
    else {
      image.addEventListener('load', ready, { once:true });
      image.addEventListener('error', () => image.classList.add('media-ready'), { once:true });
    }
  }
}

export function setupVideoPlayback(videos) {
  const mobile = matchMedia('(max-width:963px)');
  const updates = new Map();
  const visible = new Set();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
      updates.get(entry.target)();
    }
  });

  for (const video of videos) {
    const desktopPoster = video.getAttribute('poster');
    const cover = new Image();
    cover.alt = '';
    cover.className = video.className + ' video-poster';
    cover.decoding = 'async';
    cover.loading = 'lazy';
    video.parentElement.classList.add('media-host');
    video.after(cover);

    const reveal = () => {
      if (!motion.matches && !video.paused) cover.classList.add('video-poster-ready');
    };
    video.addEventListener('playing', () => {
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(reveal);
      else reveal();
    });
    function update() {
      const poster = mobile.matches && video.dataset.mobilePoster || desktopPoster;
      if (cover.getAttribute('src') !== poster) cover.src = poster;
      if (video.getAttribute('poster') !== poster) video.poster = poster;
      if (motion.matches) cover.classList.remove('video-poster-ready');
      if (!visible.has(video) || document.hidden || motion.matches || video.closest('[hidden]')) {
        video.pause();
        return;
      }
      if (!video.hasAttribute('src')) video.src = video.dataset.src;
      video.play().catch(() => {});
    }
    updates.set(video, update);
    observer.observe(video);
    update();
  }
  function refresh() {
    for (const update of updates.values()) update();
  }
  mobile.addEventListener('change', refresh);
  motion.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
}
