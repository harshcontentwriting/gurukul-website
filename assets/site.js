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

  // The sky behind the daily schedule follows the hour of each entry
  const hourOf = time => {
    const m = /(\d+)(?::(\d+))?\s*(AM|PM)/i.exec(time) || [0, 12, 0, 'PM'];
    return (+m[1] % 12) + (+m[2] || 0) / 60 + (/pm/i.test(m[3]) ? 12 : 0);
  };
  const skyAt = h => h < 5 ? ['#141a38', '#231f4c'] : h < 6 ? ['#231f4c', '#3a2b63']
    : h < 9 ? ['#fbe6bd', '#f3efd6'] : h < 12 ? ['#f3efd6', '#dfeeee']
    : h < 15 ? ['#dfeeee', '#eceedb'] : h < 18 ? ['#eceedb', '#f8dfae'] : ['#2c2350', '#141a38'];

  const lists = {
    day: d => {
      let night = true;
      return d.academics.daily_schedule.map(item => {
        const h = hourOf(item.time), dark = h < 6 || h >= 18, [a, b] = skyAt(h);
        const change = dark === night ? '' : `<div class="${dark ? 'sunset' : 'sunrise'}" aria-hidden="true"></div>`;
        night = dark;
        const [clock, half = ''] = item.time.split(' ');
        return `${change}<section class="stop ${dark ? 'night' : 'light'}" style="--sky:linear-gradient(${a},${b})"><div class="wrap">
          <div><time>${esc(clock)}<small>${esc(half)}</small></time><h3>${esc(item.activity)}</h3>${item.note ? `<p>${esc(item.note)}</p>` : ''}</div>
          ${item.image ? photo(item.image, item.activity) : ''}</div></section>`;
      }).join('');
    },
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
  }).catch(err => console.error('Could not load the page content:', err));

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
