/* JavaScript thuần, không dùng thư viện ngoài */
(() => {
  'use strict';
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const tpl = (id) => document.getElementById(id)?.content.cloneNode(true);

  /* ---------- Hiện dần khi cuộn ---------- */
  // Nội dung đã nằm trong màn hình đầu tiên thì hiện ngay; chỉ khối ở dưới mới ẩn chờ cuộn tới.
  const reveal = new IntersectionObserver((entries) => {
    entries.filter((e) => !e.isIntersecting).forEach((e) => {
      const el = e.target;
      el.classList.add('is-waiting');
      if (el.closest('header, nav, footer')) return;
      // Chọn kiểu xuất hiện theo vị trí: trái/phải trượt ngang, thẻ trong lưới thì zoom, còn lại trượt lên
      const r = el.getBoundingClientRect(), vw = innerWidth, cx = r.left + r.width / 2;
      const siblings = el.parentElement ? el.parentElement.children.length : 1;
      let from = 'translateY(60px)';
      if (r.width < vw * 0.62 && cx < vw * 0.42) from = 'translateX(-80px)';
      else if (r.width < vw * 0.62 && cx > vw * 0.58) from = 'translateX(80px)';
      else if (r.width < vw * 0.62 && siblings >= 3) from = 'translateY(40px) scale(.88)';
      el.style.setProperty('--from', from);
    });
    entries.filter((e) => e.isIntersecting).forEach((entry, i) => {
      const el = entry.target;
      reveal.unobserve(el);
      if (!el.classList.contains('is-waiting')) {
        el.removeAttribute('data-reveal');
        return;
      }
      el.classList.remove('is-waiting');
      el.style.setProperty('--delay', `${Math.min(i, 8) * 0.07}s`);
      el.classList.add('is-visible');
      el.addEventListener('animationend', (ev) => {
        if (ev.target !== el) return;
        el.removeAttribute('data-reveal');
        el.classList.remove('is-visible');
      });
    });
  });
  $$('[data-reveal]').forEach((el) => reveal.observe(el));

  /* ---------- Hiệu ứng xuất hiện cho từng section ---------- */
  // Tự gắn hiệu ứng cho các khối nằm dưới màn hình đầu: tiêu đề trượt lên, lưới thẻ hiện lần lượt (zoom/trượt),
  // bố cục 2 cột thì cột trái trượt từ trái, cột phải trượt từ phải.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const vh = innerHeight;
    const skip = (el) => el.closest('header, footer, nav, .hero, .slider-hero, [data-reveal]') || el.querySelector('[data-reveal]')
      || ['absolute', 'fixed', 'sticky'].includes(getComputedStyle(el).position);
    const kids = (el) => [...el.children].filter((c) => !['SCRIPT', 'STYLE', 'TEMPLATE'].includes(c.tagName));
    const targets = [];
    const add = (el, type, i = 0) => {
      if (!skip(el) && el.getBoundingClientRect().top > vh * 0.9) targets.push([el, type, i]);
    };
    $$('main section, section').forEach((sec) => {
      if (sec.closest('header, footer, .hero, .slider-hero')) return;
      let box = sec;
      while (kids(box).length === 1 && kids(box)[0].tagName === 'DIV') box = kids(box)[0];
      kids(box).forEach((blk) => {
        const cs = getComputedStyle(blk);
        const sub = kids(blk);
        const isGrid = cs.display === 'grid' || (cs.display === 'flex' && cs.flexWrap === 'wrap');
        if (isGrid && sub.length >= 2) {
          const twoCol = sub.length === 2 && blk.getBoundingClientRect().width > 700 && sub[0].getBoundingClientRect().top === sub[1].getBoundingClientRect().top;
          sub.forEach((c, i) => add(c, twoCol ? (i ? 'right' : 'left') : (sub.length > 4 ? 'zoom' : 'up'), twoCol ? 0 : i % 4));
        } else add(blk, 'up');
      });
    });
    const io = new IntersectionObserver((entries) => {
      entries.filter((e) => e.isIntersecting).forEach((e) => {
        const el = e.target;
        io.unobserve(el);
        el.classList.add('anim-in');
        setTimeout(() => {
          el.classList.remove('anim', 'anim-in', 'anim-up', 'anim-left', 'anim-right', 'anim-zoom');
          el.style.transitionDelay = '';
        }, 1100 + (+el.dataset.animDelay || 0));
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    targets.forEach(([el, type, i]) => {
      el.classList.add('anim', `anim-${type}`);
      el.style.transitionDelay = `${i * 0.1}s`;
      el.dataset.animDelay = i * 100;
      io.observe(el);
    });
  }

  /* ---------- Bản đồ chỉ tải khi cuộn gần tới ---------- */
  const maps = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach(({ target }) => {
      maps.unobserve(target);
      target.src = target.dataset.src;
    });
  }, { rootMargin: '300px' });
  $$('iframe[data-src]').forEach((frame) => maps.observe(frame));

  /* ---------- Header đổi nền khi cuộn ---------- */
  const header = $('header');
  const solid = ['border-b', 'border-[var(--brand-secondary)]/10', 'bg-white/90', 'shadow-sm', 'backdrop-blur-md'];
  const onScroll = () => {
    const scrolled = window.scrollY > 10;
    solid.forEach((c) => header.classList.toggle(c, scrolled));
    header.classList.toggle('bg-transparent', !scrolled);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Popup dùng chung ---------- */
  let current = null;
  const closePopup = () => {
    if (!current) return;
    current.host.remove();
    document.body.style.overflow = '';
    document.removeEventListener('keydown', current.onKey);
    current = null;
  };
  const openPopup = (id, { lock = true } = {}) => {
    closePopup();
    const host = document.createElement('div');
    host.append(tpl(id));
    host.firstElementChild.classList.add('pop-fade');
    host.children[1]?.classList.add('pop-panel');
    document.body.append(host);
    if (lock) document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') closePopup(); };
    document.addEventListener('keydown', onKey);
    current = { host, onKey };
    host.firstElementChild.addEventListener('click', closePopup);
    $$('[data-close]', host).forEach((b) => b.addEventListener('click', closePopup));
    $$('[data-go]', host).forEach((b) => b.addEventListener('click', () => { window.location.href = b.dataset.go; }));
    $$('[data-copy]', host).forEach((b) => b.addEventListener('click', async () => {
      const original = b.innerHTML;
      try {
        await navigator.clipboard.writeText(b.dataset.copy);
        b.innerHTML = b.dataset.copied;
        setTimeout(() => { b.innerHTML = original; }, 2000);
      } catch (err) {
        console.error('Không sao chép được số điện thoại', err);
      }
    }));
    return host;
  };
  $$('[data-popup]').forEach((b) => b.addEventListener('click', () => openPopup(b.dataset.popup)));

  /* ---------- Menu mobile ---------- */
  const menuButton = $('[data-menu-button]');
  if (menuButton) {
    const openIcon = menuButton.innerHTML;
    const closeIcon = tpl('tpl-close-icon');
    let menu = null;
    const setMenu = (open) => {
      if (open === Boolean(menu)) return;
      if (open) {
        menu = document.createElement('div');
        menu.append(tpl('tpl-menu'));
        menu.children[0].classList.add('pop-fade');
        menu.children[1].classList.add('menu-in');
        menu.children[0].addEventListener('click', () => setMenu(false));
        $$('a', menu).forEach((a) => a.addEventListener('click', () => setMenu(false)));
        header.after(menu);
        menuButton.replaceChildren(closeIcon.cloneNode(true));
      } else {
        menu.remove();
        menu = null;
        menuButton.innerHTML = openIcon;
      }
      menuButton.setAttribute('aria-expanded', String(open));
    };
    menuButton.addEventListener('click', () => setMenu(!menu));
    window.matchMedia('(min-width: 1024px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });
  }

  /* ---------- Tooltip nút gọi điện ---------- */
  const phone = $('[data-phone-wrap]');
  if (phone) {
    let tip = null;
    phone.addEventListener('mouseenter', () => {
      if (tip) return;
      tip = tpl('tpl-phone-tip').firstElementChild;
      tip.classList.add('pop-fade');
      phone.append(tip);
    });
    phone.addEventListener('mouseleave', () => { tip?.remove(); tip = null; });
  }

  /* ---------- Slider ---------- */
  const initSlider = (el, { delay, loop, view }) => {
    const wrapper = $('.swiper-wrapper', el);
    const slides = [...wrapper.children];
    const dots = $('.swiper-pagination', el);
    const scope = el.closest('[data-slider-scope]') || el.parentElement;
    let index = 0, per = 1, gap = 0, timer = 0, busy = false;
    if (loop) {
      const first = slides[0].cloneNode(true);
      const last = slides[slides.length - 1].cloneNode(true);
      [first, last].forEach((c) => c.setAttribute('aria-hidden', 'true'));
      wrapper.append(first);
      wrapper.prepend(last);
    }
    const pages = () => (loop ? slides.length : slides.length - per + 1);
    const paint = (animate = true) => {
      const width = (el.clientWidth - gap * (per - 1)) / per;
      wrapper.style.transition = animate ? '' : 'none';
      wrapper.style.transform = `translate3d(${-(index + (loop ? 1 : 0)) * (width + gap)}px, 0, 0)`;
      const active = ((index % slides.length) + slides.length) % slides.length;
      [...dots.children].forEach((d, i) => d.classList.toggle('swiper-pagination-bullet-active', i === active));
    };
    const settle = () => {
      busy = false;
      if (loop && (index < 0 || index >= slides.length)) {
        index = (index + slides.length) % slides.length;
        paint(false);
        wrapper.getBoundingClientRect();
      }
    };
    const go = (next) => {
      if (loop) {
        if (busy) return;
        busy = true;
        setTimeout(settle, 320);
        index = next;
      } else {
        index = Math.max(0, Math.min(next, pages() - 1));
      }
      paint();
    };
    const play = () => {
      clearInterval(timer);
      timer = setInterval(() => {
        if (document.hidden) return;
        go(!loop && index >= pages() - 1 ? 0 : index + 1);
      }, delay);
    };
    const layout = () => {
      ({ per, gap } = view());
      const width = (el.clientWidth - gap * (per - 1)) / per;
      [...wrapper.children].forEach((s) => { s.style.width = `${width}px`; s.style.marginRight = `${gap}px`; });
      index = Math.min(index, pages() - 1);
      dots.classList.add('swiper-pagination-bullets', 'swiper-pagination-horizontal', 'swiper-pagination-clickable');
      dots.replaceChildren(...Array.from({ length: pages() }, (_, i) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'swiper-pagination-bullet';
        dot.setAttribute('aria-label', `Slide ${i + 1}`);
        dot.addEventListener('click', () => { go(i); play(); });
        return dot;
      }));
      paint(false);
    };
    el.classList.add('swiper-initialized', 'swiper-horizontal');
    $('[aria-label="Previous slide"]', scope)?.addEventListener('click', () => { go(index - 1); play(); });
    $('[aria-label="Next slide"]', scope)?.addEventListener('click', () => { go(index + 1); play(); });
    let startX = null;
    el.addEventListener('pointerdown', (e) => { startX = e.clientX; });
    el.addEventListener('pointerup', (e) => {
      if (startX !== null && Math.abs(e.clientX - startX) > 40) { go(index + (e.clientX < startX ? 1 : -1)); play(); }
      startX = null;
    });
    el.addEventListener('pointercancel', () => { startX = null; });
    el.addEventListener('dragstart', (e) => e.preventDefault());
    window.addEventListener('resize', layout);
    layout();
    play();
  };
  const gallery = $('.swiper');
  if (gallery) {
    initSlider(gallery, {
      delay: 3500,
      loop: false,
      view: () => {
        if (window.innerWidth >= 1024) return { per: 3, gap: 30 };
        if (window.innerWidth >= 640) return { per: 2, gap: 20 };
        return { per: 1, gap: 30 };
      },
    });
  }

  /* ---------- Banner trang chủ dạng slide ---------- */
  const hero = $('.slider-hero');
  const heroSlides = hero ? $$('.slider-hero__slide', hero) : [];
  if (heroSlides.length > 1) {
    const heroDots = $('.slider-hero__dots', hero);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cur = 0, heroTimer = 0, paused = false;
    const show = (n) => {
      cur = (n + heroSlides.length) % heroSlides.length;
      heroSlides.forEach((s, i) => {
        s.classList.toggle('is-active', i === cur);
        s.toggleAttribute('inert', i !== cur);
        s.setAttribute('aria-hidden', i === cur ? 'false' : 'true');
      });
      [...heroDots.children].forEach((d, i) => {
        d.classList.toggle('is-active', i === cur);
        d.setAttribute('aria-current', i === cur ? 'true' : 'false');
      });
    };
    const start = () => {
      clearInterval(heroTimer);
      if (reduce) return;
      heroTimer = setInterval(() => { if (!paused && !document.hidden) show(cur + 1); }, 6000);
    };
    heroSlides.forEach((_, i) => {
      const d = document.createElement('button');
      d.type = 'button';
      d.className = 'slider-hero__dot';
      d.setAttribute('aria-label', `Slide ${i + 1}`);
      d.addEventListener('click', () => { show(i); start(); });
      heroDots.append(d);
    });
    $('[data-hero-prev]', hero).addEventListener('click', () => { show(cur - 1); start(); });
    $('[data-hero-next]', hero).addEventListener('click', () => { show(cur + 1); start(); });
    hero.addEventListener('mouseenter', () => { paused = true; });
    hero.addEventListener('mouseleave', () => { paused = false; });
    hero.addEventListener('focusin', () => { paused = true; });
    hero.addEventListener('focusout', () => { paused = false; });
    let hx = null;
    hero.addEventListener('pointerdown', (e) => { hx = e.clientX; });
    hero.addEventListener('pointerup', (e) => {
      if (hx !== null && Math.abs(e.clientX - hx) > 50) { show(cur + (e.clientX < hx ? 1 : -1)); start(); }
      hx = null;
    });
    show(0);
    start();
  }

  /* ---------- Thẻ nghiêng 3D ---------- */
  $$('[data-tilt]').forEach((card) => {
    const layers = $$('[data-depth]', card);
    const setDepth = (on) => layers.forEach((l) => { l.style.transform = `translateZ(${on ? l.dataset.depth : 0}px)`; });
    card.addEventListener('mouseenter', () => setDepth(true));
    card.addEventListener('mousemove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.transform = `rotateY(${(e.clientX - r.left - r.width / 2) / 25}deg) rotateX(${(e.clientY - r.top - r.height / 2) / 25}deg)`;
    });
    card.addEventListener('mouseleave', () => { card.style.transform = ''; setDepth(false); });
  });

  /* ---------- Quy trình 5 bước tự chạy ---------- */
  const steps = $$('.step-item');
  if (steps.length) {
    const panels = $$('.step-panel');
    const on = ['border-[var(--brand-primary)]', 'bg-[var(--brand-primary)]/10', 'text-[var(--brand-primary)]', 'scale-110'];
    const off = ['border-[var(--brand-secondary)]/30', 'bg-[var(--brand-surface)]', 'text-[var(--brand-text)]/50'];
    let active = 0, timer = 0;
    const show = (n) => {
      active = n;
      steps.forEach((s, i) => {
        const isOn = i === n;
        s.classList.toggle('is-active', isOn);
        const icon = s.firstElementChild;
        on.forEach((c) => icon.classList.toggle(c, isOn));
        off.forEach((c) => icon.classList.toggle(c, !isOn));
        icon.style.boxShadow = isOn ? '0 0 15px var(--brand-primary)' : '';
      });
      panels.forEach((p, i) => p.classList.toggle('is-active', i === n));
      clearTimeout(timer);
      timer = setTimeout(() => show((n + 1) % steps.length), 4100);
    };
    steps.forEach((s, i) => s.addEventListener('click', () => show(i)));
    show(active);
  }

  /* ---------- Chi tiết dự án ---------- */
  $$('[data-project]').forEach((card) => {
    card.tabIndex = 0;
    const open = () => openPopup(card.dataset.project);
    card.addEventListener('click', open);
    card.addEventListener('keydown', (e) => { if (e.key === 'Enter') open(); });
  });

  /* ---------- Mục lục dịch vụ: tô đậm mục đang xem ---------- */
  const serviceNav = $('.dv-nav ul');
  if (serviceNav) {
    const links = $$('a', serviceNav);
    const sections = links.map((a) => $(a.getAttribute('href')));
    let current = -1;
    const mark = () => {
      const line = window.innerHeight * 0.4;
      const next = sections.reduce((found, s, i) => (s.getBoundingClientRect().top <= line ? i : found), -1);
      if (next === current) return;
      current = next;
      links.forEach((a, i) => (i === next ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
      const link = links[Math.max(next, 0)];
      // Chỉ cuộn ngang thanh mục lục, không đụng tới vị trí cuộn của trang
      serviceNav.scrollTo({ left: link.offsetLeft - (serviceNav.clientWidth - link.offsetWidth) / 2 });
    };
    window.addEventListener('scroll', mark, { passive: true });
    window.addEventListener('resize', mark);
    mark();
  }

  /* ---------- Lọc dự án theo nhóm việc ---------- */
  const filterButtons = $$('[data-filter]');
  if (filterButtons.length) {
    const cards = $$('.da-item');
    const grid = $('.da-grid');
    filterButtons.forEach((button) => button.addEventListener('click', () => {
      const group = button.dataset.filter;
      filterButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      cards.forEach((card) => { card.hidden = Boolean(group) && card.dataset.group !== group; });
      $('.da-status').textContent = `Đang hiển thị ${cards.filter((card) => !card.hidden).length} dự án`;
      // Đang cuộn sâu thì đưa người xem về đầu danh sách vừa lọc
      if (grid.getBoundingClientRect().top < 0) grid.scrollIntoView();
    }));
  }

  /* ---------- Thư viện ảnh dịch vụ ---------- */
  $$('[data-gallery]').forEach((article) => {
    const images = JSON.parse(article.dataset.gallery);
    $$('button', article).forEach((button, order) => {
      button.addEventListener('click', () => {
        let i = order;
        const host = openPopup('tpl-lightbox');
        const img = $('img', host), caption = $('[data-caption]', host);
        const prev = $('[data-prev]', host), next = $('[data-next]', host);
        const render = () => {
          // Ảnh mẫu trong template có srcset của dịch vụ khác; phải bỏ đi, nếu không trình duyệt ưu tiên srcset thay vì src
          img.removeAttribute('srcset');
          img.removeAttribute('sizes');
          img.src = images[i].src;
          img.alt = images[i].alt;
          caption.textContent = `${images[i].alt} • ${i + 1} / ${images.length}`;
          prev.hidden = i === 0;
          next.hidden = i === images.length - 1;
        };
        prev.addEventListener('click', () => { i -= 1; render(); });
        next.addEventListener('click', () => { i += 1; render(); });
        render();
      });
    });
  });
  /* ---------- Tin tức: lọc chuyên mục + phân trang ---------- */
  const blogList = $('#blog-list');
  if (blogList) {
    const items = $$('.blog-item', blogList);
    const perPage = Number(blogList.dataset.perPage) || 4;
    const pager = $('.blog-pager');
    const empty = $('.blog-empty');
    let filter = '', page = 1;
    const render = (scroll) => {
      const match = items.filter((el) => !filter || el.dataset.cat === filter);
      const pages = Math.max(1, Math.ceil(match.length / perPage));
      page = Math.min(page, pages);
      items.forEach((el) => { el.hidden = true; });
      match.slice((page - 1) * perPage, page * perPage).forEach((el) => { el.hidden = false; });
      empty.hidden = match.length > 0;
      pager.hidden = pages < 2;
      pager.replaceChildren();
      const add = (label, target, opts = {}) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        if (opts.aria) b.setAttribute('aria-label', opts.aria);
        if (opts.current) b.setAttribute('aria-current', 'page');
        b.disabled = Boolean(opts.disabled);
        b.addEventListener('click', () => { page = target; render(true); });
        pager.append(b);
      };
      add('‹', page - 1, { aria: 'Trang trước', disabled: page === 1 });
      for (let n = 1; n <= pages; n += 1) add(String(n), n, { aria: `Trang ${n}`, current: n === page });
      add('›', page + 1, { aria: 'Trang sau', disabled: page === pages });
      if (scroll) blogList.scrollIntoView({ block: 'start' });
    };
    $$('.blog-cats button').forEach((btn) => btn.addEventListener('click', () => {
      filter = btn.dataset.filter;
      page = 1;
      $$('.blog-cats button').forEach((b) => {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      render(false);
    }));
    render(false);
  }
})();
