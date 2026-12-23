// Shared by every page. Text and photos come from /_data/content.json, which the /admin screen edits.
(() => {
  const $ = (s, root = document) => root.querySelector(s);
  const get = (data, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), data);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const photo = (src, alt) => `<figure><img src="${esc(src)}" alt="${esc(alt)}" loading="lazy"></figure>`;

  // Phone menu
  const menu = $('.menu'), nav = $('.nav');
  if (menu) menu.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menu.setAttribute('aria-expanded', open);
    menu.textContent = open ? 'Close' : 'Menu';
  });

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hourOf = time => {
    const m = /(\d+)(?::(\d+))?\s*(AM|PM)/i.exec(time) || [0, 12, 0, 'PM'];
    return (+m[1] % 12) + (+m[2] || 0) / 60 + (/pm/i.test(m[3]) ? 12 : 0);
  };

  // "Move the sun": one day at the Gurukula. The sun sets the time; sky, photo and words follow.
  // Each row: hour, top of sky, bottom of sky, sun colour
  const SKY = [
    [4.5, '#10152f', '#2f2857', '#e9e6d8'], [5.5, '#2a2450', '#a5486a', '#f3dcc0'], [6.5, '#6d7fb5', '#f9b05c', '#ff8a3d'],
    [9, '#8cc3dd', '#e6f1ec', '#ffd45e'], [13, '#6fb4dc', '#d9eef3', '#ffe27a'], [16, '#8fc0d6', '#f6e3b4', '#ffc94d'],
    [17.4, '#7a5d92', '#f0853f', '#ff7a33'], [18, '#2b2558', '#a8475a', '#f6a35c']
  ];
  const mix = (a, b, t) => '#' + [1, 3, 5].map(i => {
    const x = parseInt(a.slice(i, i + 2), 16), y = parseInt(b.slice(i, i + 2), 16);
    return Math.round(x + (y - x) * t).toString(16).padStart(2, '0');
  }).join('');
  function startDay(root, stops) {
    const hours = stops.map(s => hourOf(s.time)), first = hours[0], last = hours[hours.length - 1];
    const sky = $('.sky', root), sun = $('.sun', root), stars = $('.stars', root), range = $('input', root), photos = $('.dayphotos', root);
    let now = first, shown = -1, frame;
    photos.innerHTML = stops.map(s => `<img src="${esc(s.image)}" alt="" loading="lazy">`).join('');
    Object.assign(range, { min: first, max: last, step: 'any', value: first });
    const nearest = h => hours.reduce((best, x, i) => Math.abs(x - h) < Math.abs(hours[best] - h) ? i : best, 0);
    const draw = h => {
      now = h;
      const k = Math.min(Math.max(SKY.findIndex(s => s[0] > h), 1) , SKY.length - 1), i = h >= SKY[SKY.length - 1][0] ? SKY.length - 1 : k;
      const a = SKY[i - 1], b = SKY[i], t = Math.min(1, Math.max(0, (h - a[0]) / (b[0] - a[0])));
      const p = (h - first) / (last - first), disc = mix(a[3], b[3], t);
      sky.style.background = `linear-gradient(${mix(a[1], b[1], t)}, ${mix(a[2], b[2], t)} 85%)`;
      stars.style.opacity = Math.max(0, h < 12 ? (6 - h) / 1.5 : (h - 17.5));
      sun.style.cssText = `left:${10 + p * 80}%;top:${62 - Math.sin(p * Math.PI) * 38}%;background:${disc};box-shadow:0 0 3rem .6rem ${disc}88`;
      const total = Math.round(h * 60 / 5) * 5, hh = Math.floor(total / 60);
      $('.clock', root).innerHTML = `${hh % 12 || 12}:${String(total % 60).padStart(2, '0')}<small>${hh < 12 ? 'AM' : 'PM'}</small>`;
      range.value = h;
      const n = nearest(h);
      if (n !== shown) {
        shown = n;
        [...photos.children].forEach((img, x) => { img.classList.toggle('on', x === n); img.alt = x === n ? stops[n].activity : ''; });
        $('h3', root).textContent = stops[n].activity;
        $('.note', root).textContent = stops[n].note || '';
        range.setAttribute('aria-valuetext', `${stops[n].time}, ${stops[n].activity}`);
        $('[data-step="-1"]', root).disabled = n === 0;
        $('[data-step="1"]', root).disabled = n === stops.length - 1;
      }
    };
    const glide = to => {
      cancelAnimationFrame(frame);
      if (calm) return draw(to);
      const from = now, start = performance.now(), time = Math.min(900, 250 + Math.abs(to - from) * 250);
      const tick = t => {
        const p = Math.min(1, (t - start) / time);
        draw(from + (to - from) * (1 - (1 - p) ** 3));
        if (p < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };
    const settle = () => glide(hours[nearest(now)]);
    const follow = e => {
      const box = sky.getBoundingClientRect(), p = ((e.clientX - box.left) / box.width - .1) / .8;
      draw(first + Math.min(1, Math.max(0, p)) * (last - first));
    };
    let dragging = false;
    sky.addEventListener('pointerdown', e => { dragging = true; cancelAnimationFrame(frame); sky.setPointerCapture(e.pointerId); follow(e); });
    sky.addEventListener('pointermove', e => { if (dragging) follow(e); });
    ['pointerup', 'pointercancel'].forEach(n => sky.addEventListener(n, () => { if (dragging) { dragging = false; settle(); } }));
    range.addEventListener('input', () => { cancelAnimationFrame(frame); draw(+range.value); });
    range.addEventListener('change', settle);
    const step = by => glide(hours[Math.min(stops.length - 1, Math.max(0, shown + by))]);
    range.addEventListener('keydown', e => {
      const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
      if (by) { e.preventDefault(); step(by); }
    });
    root.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => step(+b.dataset.step)));
    draw(first);
  }

  const lists = {
    times: d => d.academics.daily_schedule.map(i => `<li><b>${esc(i.time)}</b><span>${esc(i.activity)}</span></li>`).join(''),
    team: d => d.about.team_members.map(m => {
      const initials = m.name.replace(/^(HG|HH|Bhakt)\s+/, '').split(' ').slice(0, 2).map(w => w[0]).join('');
      return `<li>${m.photo ? `<img class="face" src="${esc(m.photo)}" alt="${esc(m.name)}" loading="lazy">` : `<span class="face initials" aria-hidden="true">${esc(initials)}</span>`}
        <div><h3>${esc(m.name)}</h3><p class="soft">${esc(m.description)}</p></div></li>`;
    }).join(''),
    projects: d => d.projects.projects.map(p => {
      const title = p.title.replace(/^\d+\.\s*/, '');
      return `<li>${photo(p.image, title)}<h3>${esc(title)}</h3><p class="soft">${esc(p.description)}</p><a class="more" href="/donate.html" aria-label="Support ${esc(title)}">Support this seva</a></li>`;
    }).join(''),
    steps: d => d.admissions.steps.map(s => `<li><h3>${esc(s.title)}</h3><p class="soft">${esc(s.text)}</p></li>`).join(''),
    faqs: d => d.admissions.faqs.map(f => `<div><h3>${esc(f.q)}</h3><p class="soft">${esc(f.a)}</p></div>`).join(''),
    seva: d => d.donate.seva_options.map(s => `<li><h3>${esc(s.title)}</h3><p class="soft">${esc(s.desc)}</p></li>`).join('')
  };

  fetch('/_data/content.json').then(r => r.json()).then(data => {
    const fill = (attr, use) => document.querySelectorAll(`[${attr}]`).forEach(el => {
      const value = get(data, el.getAttribute(attr));
      if (value) use(el, value);
    });
    fill('data-text', (el, v) => { el.textContent = v; });
    fill('data-src', (el, v) => { if (el.getAttribute('src') !== v) el.src = v; });
    fill('data-href', (el, v) => { el.href = v; });
    document.querySelectorAll('[data-list]').forEach(el => { el.innerHTML = lists[el.dataset.list](data); });
    if ($('.day')) startDay($('.day'), data.academics.daily_schedule);
  }).catch(err => console.error('Could not load the page content:', err));

  // Shiksha, sadhana, seva: one panel at a time
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const pick = tab => tabs.forEach(t => {
    const on = t === tab;
    t.setAttribute('aria-selected', on);
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
  });
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => pick(tab));
    tab.addEventListener('keydown', e => {
      const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (by) { const next = tabs[(i + by + tabs.length) % tabs.length]; pick(next); next.focus(); }
    });
  });

  // How many days of prasadam: ₹501 a day
  document.querySelectorAll('[data-days]').forEach((button, _, all) => button.addEventListener('click', () => {
    const days = +button.dataset.days;
    all.forEach(b => b.setAttribute('aria-pressed', b === button));
    $('.sum').textContent = '₹' + (501 * days).toLocaleString('en-IN');
    $('.sumtext').textContent = `gives prasadam to every student for ${{ 1: 'a day', 7: 'a week' }[days] || days + ' days'}.`;
  }));

  // The small sun under the menu follows how far down the page you are
  const trail = $('.trail');
  if (trail) {
    const move = () => trail.style.setProperty('--read', Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)));
    addEventListener('scroll', move, { passive: true });
    move();
  }

  // Lines of light draw themselves as they come into view
  if (!calm) {
    const light = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.remove('wait'); light.unobserve(e.target); }
    }), { rootMargin: '0px 0px -15%' });
    document.querySelectorAll('.thread').forEach(t => { t.classList.add('wait'); light.observe(t); });
  }

  // Story chapters: mark the one being read
  const chapters = [...document.querySelectorAll('.chapters a')];
  if (chapters.length) {
    const watch = new IntersectionObserver(entries => entries.forEach(e => {
      chapters.find(a => a.hash === '#' + e.target.id).classList.toggle('on', e.isIntersecting);
    }), { rootMargin: '-35% 0px -60%' });
    chapters.forEach(a => watch.observe($(a.hash)));
  }

  // Copy buttons for the bank details
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      // Fallback for older browsers and in-app browsers
      const field = document.createElement('textarea');
      field.value = text;
      field.readOnly = true;
      field.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(field);
      field.select();
      let copied = false;
      try { copied = document.execCommand('copy'); } catch (err) {}
      field.remove();
      return copied;
    }
  }
  document.querySelectorAll('[data-copy]').forEach(button => {
    const label = button.getAttribute('aria-label');
    let timer;
    button.addEventListener('click', async () => {
      const message = await copyText(button.dataset.copy) ? 'Copied' : 'Not copied';
      button.textContent = message;
      button.setAttribute('aria-label', message);
      clearTimeout(timer);
      timer = setTimeout(() => {
        button.textContent = 'Copy';
        button.setAttribute('aria-label', label);
      }, 2000);
    });
  });

  // Admission enquiry: opens WhatsApp with the message ready. Nothing is stored by the website.
  const form = $('#enquiry-form');
  if (form) form.addEventListener('submit', event => {
    event.preventDefault();
    const f = new FormData(form), question = f.get('question').trim();
    const lines = ['Hare Krishna! I would like to ask about admission.', '',
      'Name: ' + f.get('parent'), 'Town or city: ' + f.get('city'),
      "Child's age: " + f.get('age'), 'Last class completed: ' + f.get('std')];
    if (question) lines.push('Question: ' + question);
    window.location.href = 'https://wa.me/919920071703?text=' + encodeURIComponent(lines.join('\n'));
  });
})();
