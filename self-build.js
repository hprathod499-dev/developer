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

  const lanes = Array.from({length:4}, (_, i) => {
    const cursor = document.createElement('div');
    cursor.className = 'build-pointer';
    cursor.setAttribute('aria-hidden', 'true');
    const outline = document.createElement('canvas');
    outline.className = 'build-outline';
    outline.setAttribute('aria-hidden', 'true');
    const pen = outline.getContext('2d');
    cursor.style.transform = 'translate('+innerWidth*(i+1)/5+'px,70px)';
    return {cursor, outline, pen};
  });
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
    lanes.forEach(({outline,cursor}) => { outline.remove(); cursor.remove(); });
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
  function point(cursor,x,y) {
    cursor.style.transform = 'translate(' + x + 'px,' + y + 'px)';
  }
  async function tracePanel(rect, el, {cursor,outline,pen}) {
    const density = Math.min(devicePixelRatio || 1, 2);
    const width = rect.width + 8;
    const height = rect.height + 8;
    outline.width = Math.ceil(width*density);
    outline.height = Math.ceil(height*density);
    Object.assign(outline.style, {
      left: (rect.left-4)+'px', top: (rect.top-4)+'px', width: width+'px',
      height: height+'px', opacity: '1'
    });
    pen.scale(density,density);
    pen.strokeStyle = getComputedStyle(el).getPropertyValue('--pink').trim() || 'currentColor';
    pen.lineWidth = 1.5;
    const w = rect.width, h = rect.height;
    const corners = [[0,0],[w,0],[w,h],[0,h],[0,0]];
    await animate(270,t => {
      pen.clearRect(0,0,width,height);
      pen.beginPath();
      pen.moveTo(4,4);
      let left = (w+h)*2*(1-(1-t)**2);
      for (let i=1;i<corners.length;i++) {
        const [x,y] = corners[i-1], [endX,endY] = corners[i];
        const length = Math.hypot(endX-x,endY-y);
        const f = Math.min(1,left/length);
        const px = x+(endX-x)*f, py = y+(endY-y)*f;
        pen.lineTo(px+4,py+4);
        if (left <= length || i === 4) {
          point(cursor,rect.left+px,rect.top+py);
          break;
        }
        left -= length;
      }
      pen.stroke();
    });
    outline.style.opacity = '0';
  }
  const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter() : null;
  async function build(el, lane) {
    const {cursor,pen} = lane;
    const rect = el.getBoundingClientRect();
    const walker = document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const stops = [];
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
    const framed = pen && el.matches('.hero .names,.card,.lang,#qfDesk,.fc,.qc,.fact,#contact .mail');
    const first = stops[0];
    const startX = !framed && first ? first.left : rect.left;
    const startY = framed ? rect.top : first ? (first.top+first.bottom)/2 : rect.top+rect.height/2;
    const travel = Math.hypot(startX-origin.left,startY-origin.top);
    await animate(Math.min(210,90+travel*.12),t => {
      const ease = t*t*(3-2*t);
      const arc = Math.sin(Math.PI*t)*Math.min(38,travel*.1);
      point(cursor,origin.left+(startX-origin.left)*ease,origin.top+(startY-origin.top)*ease-arc);
    });
    if (running && framed) {
      await tracePanel(rect,el,lane);
      const x = first ? first.left : rect.left;
      const y = first ? (first.top+first.bottom)/2 : rect.top+rect.height/2;
      await animate(100,t => {
        const eased = t*t*(3-2*t);
        point(cursor,rect.left+(x-rect.left)*eased,rect.top+(y-rect.top)*eased);
      });
    }
    if (!running) return;
    el.classList.add('build-active');
    el.classList.remove('build-pending');
    cursor.classList.toggle('is-typing',stops.length > 0);
    await animate(Math.max(160,Math.min(900,stops.length*8)), t => {
      const progress = t*stops.length;
      const r = stops[Math.min(stops.length-1,Math.floor(progress))];
      const fraction = t === 1 ? 1 : progress-Math.floor(progress);
      const clamp = (v,max) => Math.max(0,Math.min(max,v));
      const x = r ? clamp(r.left+r.width*fraction-rect.left,rect.width) : t*rect.width;
      const above = r ? clamp(r.top-rect.top,rect.height) : 0;
      const bottom = r ? clamp(r.bottom-rect.top,rect.height) : rect.height;
      el.style.setProperty('--build-mask',
        'linear-gradient(#000 0 0) 0 0 / 100% '+above+'px no-repeat,'+
        'linear-gradient(#000 0 0) 0 '+above+'px / '+x+'px '+Math.max(0,bottom-above)+'px no-repeat');
      if (r) cursor.style.setProperty('--caret-height',Math.max(12,Math.min(70,bottom-above))+'px');
      point(cursor,rect.left+x,rect.top+(above+bottom)/2);
    });
    cursor.classList.remove('is-typing');
    el.classList.remove('build-active');
    el.style.removeProperty('--build-mask');
  }
  async function play() {
    try {
      root.classList.add('self-building');
      parts.forEach(el => el.classList.add('build-pending'));
      document.body.append(skip);
      lanes.forEach(({outline,cursor}) => document.body.append(outline,cursor));
      for (let i=0; running && i<parts.length;) {
        const first = parts[i++];
        const group = [first];
        const section = first.closest('nav,header,section');
        let {top,bottom} = first.getBoundingClientRect();
        // Share one scroll position across all cursors. Stack fewer tasks on short screens.
        while (i<parts.length && group.length<lanes.length && parts[i].closest('nav,header,section')===section) {
          const box = parts[i].getBoundingClientRect();
          const low = Math.max(bottom,box.bottom);
          const high = Math.min(top,box.top);
          if (low-high > innerHeight*.67) break;
          top = high;
          bottom = low;
          group.push(parts[i++]);
        }
        lanes.forEach(({cursor},j) => { cursor.hidden = j>=group.length; });
        if (!first.closest('nav') && (top<65 || bottom>innerHeight*.88)) {
          const start = scrollY;
          const target = Math.max(start,Math.min(start+top-innerHeight*.18,
            document.documentElement.scrollHeight-innerHeight));
          const distance = target-start;
          if (distance>1) {
            const duration = Math.min(840,Math.max(240,distance*.68));
            await animate(duration,t => window.scrollTo({
              top:start+distance*t*t*(3-2*t), behavior:'instant'
            }));
          }
        }
        if (running) await Promise.all(group.map((el,j) => build(el,lanes[j])));
      }
    } finally { finish(); }
  }
  play();
})();
