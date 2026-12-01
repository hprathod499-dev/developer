(() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  if (reducedMotion.matches || location.hash || scrollY > 10 ||
      performance.getEntriesByType('navigation')[0]?.type === 'back_forward') return;

  const selectors = [
    '.nav .logo', '.nav .seg', '.nav .links', '.nav > .cta', '.hero .eyebrow', '.hero h1', '.hero .lede', '.hero .names', '.hero .actions',
    '.hero .small-note', '.hero .ribbon', '.band', '#typing h2', '#typing .sub', '.speed .card',
    '.store .lang', '.stats > div', '.pin-head', '.texts .txt.on > *', '.qfx-head > *', '#qfDesk', '.qf-feats .fc',
    '.qf-cta', '#features .eyebrow', '#features h2', '#features .sub', '.scatter .qc',
    '.about .eyebrow', '.about h2', '.about p', '.facts .fact', '#contact h2',
    '#contact .mail', 'footer .mark', 'footer .foot'
  ];
  const parts = [...document.querySelectorAll(selectors.join(','))]
    .filter(el => el.getClientRects().length && el.getBoundingClientRect().height);
  if (!parts.length) return;

  const cursor = document.createElement('div');
  cursor.className = 'build-pointer';
  cursor.setAttribute('aria-hidden', 'true');
  const skip = document.createElement('button');
  skip.type = 'button';
  skip.className = 'build-skip';
  skip.textContent = 'Skip animation';
  const root = document.documentElement;
  const listeners = new AbortController();
  let running = true;
  function finish() {
    running = false;
    listeners.abort();
    root.classList.remove('self-building');
    parts.forEach(el => {
      el.classList.remove('build-pending','build-active');
      el.style.removeProperty('--build-mask');
    });
    cursor.remove();
    skip.remove();
  }
  const on = (target, event, fn) => target.addEventListener(event, fn,
    { signal: listeners.signal, passive: true, capture: true });
  for (const event of ['wheel','touchstart','pointerdown','keydown','pagehide','hashchange'])
    on(window,event,finish);
  on(skip,'click',finish);
  on(reducedMotion,'change',finish);
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  async function animate(ms, draw) {
    const start = performance.now();
    while (running) {
      const t = Math.min(1,(performance.now()-start)/ms);
      draw(t);
      if (t === 1) break;
      await frame();
    }
  }
  function point(x,y) {
    cursor.style.transform = 'translate(' + x + 'px,' + y + 'px)';
  }
  async function build(el) {
    const box = el.getBoundingClientRect();
    const y = scrollY;
    const low = Math.min(innerHeight * .85,innerHeight - 32);
    const needsScroll = !el.closest('.nav') && (box.bottom > low || box.top < 65);
    const top = Math.min(Math.max(0,document.documentElement.scrollHeight-innerHeight),
      Math.max(0,y+box.top-innerHeight*.22));
    if (needsScroll) await animate(350,t => window.scrollTo(0,y+(top-y)*(1-(1-t)**3)));
    if (!running) return;

    const rect = el.getBoundingClientRect();
    const walker = document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const stops = [];
    const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter() : null;
    // Measure the live text once. The reveal leaves the actual characters and layout intact.
    if (!el.matches('.band,#qfDesk,.hero .names,.hero .ribbon,.nav .logo,.app-big')) {
      for (let node; (node=walker.nextNode());) {
        if (!node.textContent.trim() || node.parentElement.closest('svg,[aria-hidden="true"],.sr')) continue;
        const segments = segmenter ? segmenter.segment(node.data) :
          Array.from(node.data.matchAll(/./gu), m => ({index:m.index,segment:m[0]}));
        for (const {index,segment} of segments) {
          range.setStart(node,index);
          range.setEnd(node,index+segment.length);
          const r = range.getBoundingClientRect();
          if (r.width && r.height) stops.push(r);
        }
      }
    }
    const origin = cursor.getBoundingClientRect();
    await animate(150,t => point(origin.left+(rect.left-origin.left)*t,
      origin.top+(rect.top+8-origin.top)*t));
    if (!running) return;
    el.classList.add('build-active');
    el.classList.remove('build-pending');
    await animate(Math.max(240,Math.min(1450,stops.length*13)), t => {
      const r = stops[Math.floor(t*(stops.length-1))];
      const clamp = (v,max) => Math.max(0,Math.min(max,v));
      const x = r ? clamp(r.right-rect.left,rect.width) : t*rect.width;
      const above = r ? clamp(r.top-rect.top,rect.height) : 0;
      const bottom = r ? clamp(r.bottom-rect.top,rect.height) : rect.height;
      el.style.setProperty('--build-mask',
        'linear-gradient(#000 0 0) 0 0 / 100% '+above+'px no-repeat,'+
        'linear-gradient(#000 0 0) 0 '+above+'px / '+x+'px '+Math.max(0,bottom-above)+'px no-repeat');
      point(rect.left+x,rect.top+(above+bottom)/2);
    });
    el.classList.remove('build-active');
    el.style.removeProperty('--build-mask');
  }
  async function play() {
    try {
      root.classList.add('self-building');
      parts.forEach(el => el.classList.add('build-pending'));
      document.body.append(cursor,skip);
      point(innerWidth*.5,70);
      for (const el of parts) {
        if (!running) break;
        await build(el);
      }
    } finally { finish(); }
  }
  play();
})();
