(function () {
  'use strict';
  window.__tagback = true;

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  var wordIndex = 0;
  function split(node) {
    Array.prototype.slice.call(node.childNodes).forEach(function (child) {
      if (child.nodeType === 1) return split(child);
      if (child.nodeType !== 3) return;
      var frag = document.createDocumentFragment();
      child.textContent.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) return frag.appendChild(document.createTextNode(' '));
        var w = document.createElement('span');
        var inner = document.createElement('span');
        w.className = 'w';
        inner.textContent = part;
        inner.style.setProperty('--i', wordIndex++);
        w.appendChild(inner);
        frag.appendChild(w);
      });
      node.replaceChild(frag, child);
    });
  }
  $$('[data-split]').forEach(function (el) { wordIndex = 0; split(el); });

  function countUp(el) {
    var end = Number(el.dataset.count), start = null;
    if (reduce) return;
    requestAnimationFrame(function tick(t) {
      if (start === null) start = t;
      var p = clamp((t - start) / 1400, 0, 1);
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 4))).toLocaleString('es-AR');
      if (p < 1) requestAnimationFrame(tick);
    });
  }

  function startReveals() {
    var targets = $$('[data-split], [data-reveal], #footerBig');
    if (!('IntersectionObserver' in window)) {
      targets.forEach(function (el) { el.classList.add('is-in'); });
      $$('.benefit').forEach(function (el) { el.classList.add('is-lit'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        $$('[data-count]', e.target).forEach(countUp);
        io.unobserve(e.target);
      });
    }, { threshold: 0.12 });
    targets.forEach(function (el) { io.observe(el); });

    var lit = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        e.target.classList.toggle('is-lit', e.isIntersecting || e.boundingClientRect.top < 0);
      });
    }, { rootMargin: '0px 0px -25% 0px' });
    $$('.benefit').forEach(function (el) { lit.observe(el); });
  }

  var intro = $('#intro');
  var introDone = false;
  function endIntro() {
    if (introDone) return;
    introDone = true;
    intro.classList.add('is-done');
    document.body.classList.remove('is-locked');
    setTimeout(startReveals, reduce ? 0 : 300);
    setTimeout(function () { intro.remove(); }, 900);
  }
  var seen = null;
  try { seen = sessionStorage.getItem('tb-intro'); } catch (e) {}
  if (reduce || seen || location.hash) {
    introDone = true;
    intro.remove();
    startReveals();
  } else {
    try { sessionStorage.setItem('tb-intro', '1'); } catch (e) {}
    document.body.classList.add('is-locked');
    setTimeout(endIntro, 3800);
    intro.addEventListener('click', endIntro);
    document.addEventListener('keydown', endIntro, { once: true });
  }

  var header = $('#header'), nav = $('#nav'), burger = $('#burger');
  function menu(open) {
    nav.classList.toggle('is-open', open);
    header.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    document.body.classList.toggle('is-locked', open);
  }
  burger.addEventListener('click', function () { menu(!nav.classList.contains('is-open')); });
  $$('a', nav).forEach(function (a) { a.addEventListener('click', function () { menu(false); }); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { menu(false); burger.focus(); }
  });

  if ('IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        $$('a', nav).forEach(function (a) { a.classList.toggle('is-active', a.hash === '#' + e.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach(function (s) { spy.observe(s); });
  }

  var progress = $('#progress');
  var processEl = $('#proceso'), track = $('#processTrack');
  var sols = $$('.sol');
  var distance = 0, lastY = window.scrollY;

  function layout() {
    var horizontal = !reduce && window.innerHeight >= 540;
    processEl.classList.toggle('is-horizontal', horizontal);
    processEl.style.height = '';
    track.style.transform = '';
    distance = 0;
    if (horizontal) {
      distance = Math.max(0, track.scrollWidth - window.innerWidth);
      processEl.style.height = (window.innerHeight + distance) + 'px';
    }
    stackTops();
    onScroll();
  }

  function stackTops() {
    sols.forEach(function (card, i) {
      var top = Math.min(84 + i * 10, window.innerHeight - card.offsetHeight - 12);
      card.style.top = top + 'px';
    });
  }

  function onScroll() {
    var y = window.scrollY, vh = window.innerHeight;
    var max = document.documentElement.scrollHeight - vh;
    progress.style.transform = 'scaleX(' + (max > 0 ? y / max : 0) + ')';
    header.classList.toggle('is-scrolled', y > 20);
    header.classList.toggle('is-hidden', y > lastY && y > 300);
    lastY = y;
    if (reduce) return;

    if (y < vh * 1.5) {
      $$('.shot').forEach(function (el) {
        el.style.setProperty('--sy', (y * Number(el.dataset.depth) / 180) + 'px');
      });
    }

    if (distance) {
      var p = clamp(-processEl.getBoundingClientRect().top / distance, 0, 1);
      track.style.transform = 'translate3d(' + (-p * distance) + 'px,0,0)';
      $('#processLine').style.transform = 'scaleX(' + p + ')';
    }

    sols.forEach(function (card, i) {
      var next = sols[i + 1];
      if (!next) { card.style.transform = ''; return; }
      var gap = next.getBoundingClientRect().top - card.getBoundingClientRect().top;
      var covered = clamp(1 - gap / card.offsetHeight, 0, 1);
      card.style.transform = 'scale(' + (1 - covered * 0.05) + ')';
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', layout);
  window.addEventListener('load', layout);
  if (document.fonts) document.fonts.ready.then(layout);
  layout();

  var VIEWS = [
    { text: 'Una propuesta concreta y una acción clara: consultar, pedir un presupuesto o reservar.',
      b: [[5,5,90,7,'','Tu marca'],[5,17,56,34,'l','Tu propuesta'],[65,17,30,34,'s','Imagen'],[5,55,28,8,'o','Consultar'],[5,69,28,25,'','Beneficio'],[36,69,28,25,'','Beneficio'],[67,69,28,25,'','Beneficio'],[36,55,28,8,'','Reservar']] },
    { text: 'Catálogo, fichas de producto y flujo de compra según el alcance definido.',
      b: [[5,5,66,7,'','Tu tienda'],[5,17,28,36,'l','Producto'],[36,17,28,36,'l','Producto'],[67,17,28,36,'l','Producto'],[5,57,28,37,'l','Producto'],[36,57,28,37,'l','Producto'],[67,57,28,37,'s','Ficha'],[75,5,20,7,'o','Carrito']] },
    { text: 'Menú por categorías, carrito, pedido por WhatsApp y panel para administrarlos.',
      b: [[29,4,42,9,'','Tu menú'],[29,16,13,7,'s','Pizzas'],[43,16,13,7,'','Combos'],[57,16,14,7,'','Bebidas'],[29,26,42,17,'l','Plato'],[29,45,42,17,'l','Plato'],[29,64,42,17,'l','Plato'],[29,84,42,12,'o','Pedir por WhatsApp']] },
    { text: 'Usuarios, paneles, operaciones y datos, con acceso mediante enlace.',
      b: [[5,5,22,89,'','Menú'],[31,5,64,11,'l','Hola, usuario'],[31,20,31,24,'s','Usuarios'],[64,20,31,24,'','Permisos'],[31,48,64,31,'','Operaciones'],[31,83,31,11,'o','Guardar'],[64,83,31,11,'','Cancelar'],[8,81,16,9,'l','Perfil']] },
    { text: 'Clientes, productos, pedidos, turnos e inventario en un entorno privado.',
      b: [[5,5,90,9,'','Panel de gestión'],[5,18,21,22,'l','Clientes'],[28,18,21,22,'l','Pedidos'],[51,18,21,22,'l','Turnos'],[74,18,21,22,'o','Inventario'],[5,44,90,15,'','Registro'],[5,61,90,15,'','Registro'],[5,78,90,16,'s','Seguimiento']] }
  ];
  var blocks = $$('#screen b'), tabs = $$('[data-view]'), current = 0, timer = null, onScreen = false;
  function show(n) {
    current = n;
    VIEWS[n].b.forEach(function (v, i) {
      var el = blocks[i];
      el.style.left = v[0] + '%'; el.style.top = v[1] + '%';
      el.style.width = v[2] + '%'; el.style.height = v[3] + '%';
      el.className = v[4];
      el.textContent = v[5];
    });
    tabs.forEach(function (t, i) { t.setAttribute('aria-selected', i === n); });
    $('#morphText').textContent = VIEWS[n].text;
  }
  function play(wait) {
    clearTimeout(timer);
    if (reduce || !onScreen) return;
    timer = setTimeout(function () {
      $('#morphText').setAttribute('aria-live', 'off');
      show((current + 1) % VIEWS.length);
      play(3200);
    }, wait);
  }
  tabs.forEach(function (t) {
    t.addEventListener('click', function () {
      $('#morphText').setAttribute('aria-live', 'polite');
      show(Number(t.dataset.view));
      play(7000);
    });
  });
  $('#morphText').setAttribute('aria-live', 'off');
  show(0);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      onScreen = entries[entries.length - 1].isIntersecting;
      play(3200);
    }, { threshold: 0.2 }).observe($('#morph'));
  }

  var viewers = [], viewRaf = 0, viewLast = 0;

  function Viewer(el) {
    var self = this;
    var img = el.querySelector('img');
    var slide = el.closest('.wash__slide');
    var pos = 0, max = 0, dir = 1, wait = 2.4, target = 0, hover = false;
    this.visible = false;

    this.live = function () {
      return !slide || slide.classList.contains('is-current') || slide.classList.contains('is-leaving');
    };

    function measure() {
      max = Math.max(0, img.offsetHeight - el.clientHeight);
      pos = clamp(pos, 0, max);
    }

    function apply() {
      img.style.transform = 'translate3d(0,' + (Math.round(-pos * 10) / 10) + 'px,0)';
    }

    this.step = function (dt) {
      if (max <= 1) { apply(); return; }
      if (hover) {
        pos += (target - pos) * (1 - Math.exp(-dt * 3));
      } else if (!reduce) {
        if (wait > 0) {
          wait -= dt;
        } else {
          var speed = clamp(max / 45, 12, 36);
          var edge = dir > 0 ? max - pos : pos;
          pos += dir * speed * clamp(edge / 160, 0.2, 1) * dt;
          if (pos >= max) { pos = max; dir = -1; wait = 2.6; }
          else if (pos <= 0) { pos = 0; dir = 1; wait = 2.6; }
        }
      }
      apply();
    };

    el.addEventListener('pointerenter', function (e) {
      if (e.pointerType !== 'touch') hover = true;
    });
    el.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var r = el.getBoundingClientRect();
      target = clamp(((e.clientY - r.top) / r.height - 0.1) / 0.8, 0, 1) * max;
      hover = true;
      kickViewers();
    });
    el.addEventListener('pointerleave', function () {
      hover = false;
      wait = 1.2;
      dir = pos > max / 2 ? -1 : 1;
    });

    if (img.complete) measure(); else img.addEventListener('load', measure);
    if ('ResizeObserver' in window) new ResizeObserver(measure).observe(el);
    window.addEventListener('resize', measure);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        self.visible = entries[entries.length - 1].isIntersecting;
        if (self.visible) kickViewers();
      }, { threshold: 0.05 }).observe(el);
    } else {
      self.visible = true;
    }
  }

  function viewLoop(now) {
    var dt = Math.min((now - viewLast) / 1000, 0.05), any = false;
    viewLast = now;
    viewers.forEach(function (v) {
      if (v.visible && v.live()) { v.step(dt); any = true; }
    });
    viewRaf = any && !document.hidden ? requestAnimationFrame(viewLoop) : 0;
  }

  function kickViewers() {
    if (viewRaf) return;
    viewLast = performance.now();
    viewRaf = requestAnimationFrame(viewLoop);
  }

  document.addEventListener('visibilitychange', kickViewers);
  $$('[data-scroll]').forEach(function (el) { viewers.push(new Viewer(el)); });

  var wash = $('#trabajos');
  var washSlides = $$('.wash__slide');
  var washBase = $('.wash__base'), washSweep = $('.wash__sweep');
  var washNum = $('#washNum'), washLine = $('#washLine'), washLive = $('#washLive');
  var washIndex = 0, washBusy = false, washPaused = false, washVisible = false, washTimer = null;
  var WASH_MS = 1100, WASH_INTERVAL = 8000;

  washSlides.forEach(function (slide) {
    var word = $('.wash__word', slide);
    word.dataset.word.split('').forEach(function (ch, k) {
      var s = document.createElement('span');
      s.textContent = ch;
      s.style.setProperty('--k', k);
      word.appendChild(s);
    });
  });

  function washCountdown() {
    if (washTimer) washTimer.cancel();
    washTimer = null;
    if (reduce || !washLine.animate) return;
    washTimer = washLine.animate({ transform: ['scaleX(0)', 'scaleX(1)'], transformOrigin: ['left', 'left'] }, { duration: WASH_INTERVAL, easing: 'linear', fill: 'forwards' });
    if (washPaused || !washVisible) washTimer.pause();
    washTimer.onfinish = function () { washGo(washIndex + 1); };
  }

  function washGo(to) {
    var n = washSlides.length;
    if (washBusy || n < 2) return;
    var next = ((to % n) + n) % n;
    if (next === washIndex) return;
    var dir = to > washIndex ? 1 : -1;
    washBusy = true;

    var k = washTimer ? clamp(Number(washTimer.currentTime || 0) / WASH_INTERVAL, 0, 1) : 0;
    if (washTimer) washTimer.cancel();
    washTimer = null;
    if (k > 0 && !reduce) washLine.animate({ transform: ['scaleX(' + k + ')', 'scaleX(0)'], transformOrigin: ['right', 'right'] }, { duration: 600, easing: 'cubic-bezier(.76, 0, .24, 1)' });

    var from = washSlides[washIndex], into = washSlides[next];
    wash.style.setProperty('--dir', dir);
    wash.style.setProperty('--ink', into.dataset.ink);
    washSweep.style.background = into.dataset.colour;
    washSweep.classList.remove('is-right', 'is-left');
    void washSweep.offsetWidth;
    washSweep.classList.add(dir > 0 ? 'is-right' : 'is-left');
    from.classList.remove('is-current');
    from.classList.add('is-leaving');
    into.classList.add('is-current', 'is-entering');
    washIndex = next;
    washNum.textContent = String(next + 1).padStart(2, '0');
    washNum.classList.remove('is-roll');
    void washNum.offsetWidth;
    washNum.classList.add('is-roll');
    washLive.textContent = 'Proyecto ' + (next + 1) + ' de ' + n + ': ' + $('h3', into).textContent;
    kickViewers();

    setTimeout(function () {
      from.classList.remove('is-leaving');
      into.classList.remove('is-entering');
      washBase.style.background = into.dataset.colour;
      washSweep.classList.remove('is-right', 'is-left');
      washBusy = false;
      washCountdown();
    }, (reduce ? 0 : WASH_MS) + 150);
  }

  $$('[data-wash]').forEach(function (b) {
    b.addEventListener('click', function () { washGo(washIndex + Number(b.dataset.wash)); });
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      washVisible = entries[entries.length - 1].isIntersecting;
      if (!washTimer) return;
      if (washVisible && !washPaused) washTimer.play(); else washTimer.pause();
    }, { threshold: 0.3 }).observe(wash);

    var preload = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      $$('.wash__card img').forEach(function (img) { img.loading = 'eager'; });
      preload.disconnect();
    }, { rootMargin: '900px 0px' });
    preload.observe(wash);
  } else {
    washVisible = true;
  }
  wash.addEventListener('pointerenter', function (e) {
    if (e.pointerType !== 'mouse') return;
    washPaused = true;
    if (washTimer) washTimer.pause();
  });
  wash.addEventListener('pointerleave', function (e) {
    if (e.pointerType !== 'mouse') return;
    washPaused = false;
    if (washTimer && washVisible) washTimer.play();
  });
  washCountdown();

  var swipe = null;
  wash.addEventListener('pointerdown', function (e) {
    swipe = e.target.closest('a, button') ? null : { x: e.clientX, y: e.clientY };
  });
  wash.addEventListener('pointerup', function (e) {
    if (!swipe) return;
    var dx = e.clientX - swipe.x;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - swipe.y)) washGo(washIndex + (dx < 0 ? 1 : -1));
    swipe = null;
  });
  window.addEventListener('keydown', function (e) {
    if (!washVisible) return;
    var tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key === 'ArrowRight') washGo(washIndex + 1);
    if (e.key === 'ArrowLeft') washGo(washIndex - 1);
  });

  if (!reduce) {
    var aim = { x: 0, y: 0 }, lean = { x: 0, y: 0 }, leanRaf = 0, leanThen = 0;
    var leanTick = function (now) {
      var k = 1 - Math.pow(0.93, Math.min(0.1, (now - leanThen) / 1000) * 60);
      leanThen = now;
      var tilt = $('.wash__tilt', washSlides[washIndex]);
      lean.x += (aim.x - lean.x) * k;
      lean.y += (aim.y - lean.y) * k;
      if (Math.abs(aim.x - lean.x) + Math.abs(aim.y - lean.y) < 0.002) {
        lean.x = aim.x;
        lean.y = aim.y;
        leanRaf = 0;
      } else {
        leanRaf = requestAnimationFrame(leanTick);
      }
      if (tilt) tilt.style.transform = 'rotateX(' + (-lean.y * 8).toFixed(3) + 'deg) rotateY(' + (lean.x * 10).toFixed(3) + 'deg)';
    };
    var leanWake = function () {
      if (leanRaf || !washVisible) return;
      leanThen = performance.now();
      leanRaf = requestAnimationFrame(leanTick);
    };
    wash.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var r = wash.getBoundingClientRect();
      aim.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      aim.y = ((e.clientY - r.top) / r.height) * 2 - 1;
      leanWake();
    });
    wash.addEventListener('pointerleave', function () {
      aim.x = 0;
      aim.y = 0;
      leanWake();
    });
  }

  var ART = ['01-sitios-web', '02-landing-pages', '03-tiendas-online', '04-delivery', '05-aplicaciones-web', '06-sistemas-de-gestion', '07-desarrollo-a-medida'];
  $$('.sol').forEach(function (card, i) {
    var url = 'assets/images/soluciones/' + ART[i] + '.webp';
    var im = new Image();
    im.onload = function () {
      card.style.setProperty('--art', 'url("' + im.src + '")');
      card.classList.add('has-art');
      window.dispatchEvent(new Event('resize'));
    };
    im.src = url;
  });

  $$('.mock__screen img, .wash__card img').forEach(function (img) {
    var hide = function () { img.style.display = 'none'; };
    img.addEventListener('error', hide);
    if (img.complete && !img.naturalWidth && img.getAttribute('loading') !== 'lazy') hide();
  });

  $$('img[src$="tagback.svg"]').forEach(function (img) {
    var hide = function () { img.style.display = 'none'; };
    img.addEventListener('error', hide);
    if (img.complete && !img.naturalWidth) hide();
  });

  if (!reduce) {
    $$('.card, .step').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty('--lx', (e.clientX - r.left) + 'px');
        el.style.setProperty('--ly', (e.clientY - r.top) + 'px');
      });
    });
    $('.hero').addEventListener('pointermove', function (e) {
      var x = e.clientX / window.innerWidth - 0.5, y = e.clientY / window.innerHeight - 0.5;
      $$('.shot').forEach(function (el) {
        var d = Number(el.dataset.depth);
        el.style.setProperty('--mx', (x * d) + 'px');
        el.style.setProperty('--my', (y * d) + 'px');
      });
    });
  }

  if (!window.matchMedia('(hover: hover)').matches && 'IntersectionObserver' in window) {
    var middle = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle('is-on', e.isIntersecting); });
    }, { rootMargin: '-38% 0px -38% 0px' });
    $$('.card, .plan, .step, .benefit').forEach(function (el) { middle.observe(el); });
  }

  var form = $('#form'), status = $('#formStatus');
  $$('[data-open]').forEach(function (card) {
    card.addEventListener('click', function () {
      var d = document.getElementById(card.dataset.open);
      d.showModal();
      d.scrollTop = 0;
      document.body.classList.add('is-locked');
    });
  });
  $$('.drawer').forEach(function (d) {
    d.addEventListener('close', function () { document.body.classList.remove('is-locked'); });
    d.addEventListener('click', function (e) {
      if (e.target === d && e.clientX < d.getBoundingClientRect().left) d.close();
    });
    $('[data-close]', d).addEventListener('click', function () { d.close(); });
  });
  $$('[data-plan]').forEach(function (button) {
    button.addEventListener('click', function () {
      var msg = form.elements.mensaje;
      if (!msg.value || /^Quiero consultar por el plan /.test(msg.value)) {
        msg.value = 'Quiero consultar por el plan ' + button.dataset.plan + '. ';
      }
      button.closest('dialog').close();
      document.body.classList.remove('is-locked');
      setTimeout(function () {
        $('#contacto').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
        form.elements.nombre.focus({ preventScroll: true });
      }, 50);
    });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var data = new FormData(form);
    var endpoint = form.dataset.endpoint;

    if (!endpoint) {
      var body = 'Nombre: ' + data.get('nombre') + '\nCorreo: ' + data.get('email') +
        '\nTeléfono: ' + data.get('telefono') + '\n\n' + data.get('mensaje');
      location.href = 'mailto:' + form.dataset.email + '?subject=' +
        encodeURIComponent('Consulta desde la web') + '&body=' + encodeURIComponent(body);
      status.textContent = 'Se abrió tu programa de correo para completar el envío.';
      return;
    }

    var button = $('button[type="submit"]', form);
    button.disabled = true;
    status.textContent = 'Enviando…';
    fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } })
      .then(function (r) {
        if (!r.ok) throw new Error(r.status);
        form.reset();
        status.textContent = '¡Gracias! Recibimos tu consulta.';
      })
      .catch(function () {
        status.textContent = 'No se pudo enviar. Escribinos a ' + form.dataset.email + '.';
      })
      .then(function () { button.disabled = false; });
  });

  function clock() {
    try {
      $('#clock').textContent = '· ' + new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Argentina/Buenos_Aires' });
    } catch (e) {}
  }
  clock();
  setInterval(clock, 30000);

  var cookies = $('#cookies');
  if (!store.get('tb-cookies')) setTimeout(function () { cookies.hidden = false; }, 3500);
  $$('[data-cookie]').forEach(function (b) {
    b.addEventListener('click', function () {
      store.set('tb-cookies', b.dataset.cookie);
      cookies.hidden = true;
      document.dispatchEvent(new CustomEvent('tb:cookies', { detail: b.dataset.cookie }));
    });
  });
})();

(function () {
  'use strict';
  var cv = document.getElementById('fxCanvas');
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext('2d');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var P = new Uint8Array(512), perm = [], i;
  for (i = 0; i < 256; i++) perm[i] = i;
  for (i = 255; i > 0; i--) { var r = Math.floor(Math.abs(Math.sin(i * 91.7) * 10000)) % (i + 1), t = perm[i]; perm[i] = perm[r]; perm[r] = t; }
  for (i = 0; i < 512; i++) P[i] = perm[i & 255];
  function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
  function lerp(t, a, b) { return a + t * (b - a); }
  function grad(h, x, y, z) { h &= 15; var u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14 ? x : z); return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); }
  function noise(x, y, z) {
    var X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
    x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
    var u = fade(x), v = fade(y), w = fade(z);
    var A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
    return lerp(w, lerp(v, lerp(u, grad(P[AA], x, y, z), grad(P[BA], x - 1, y, z)), lerp(u, grad(P[AB], x, y - 1, z), grad(P[BB], x - 1, y - 1, z))),
      lerp(v, lerp(u, grad(P[AA + 1], x, y, z - 1), grad(P[BA + 1], x - 1, y, z - 1)), lerp(u, grad(P[AB + 1], x, y - 1, z - 1), grad(P[BB + 1], x - 1, y - 1, z - 1))));
  }

  var W, H, dpr, cell, cols, rows, field;
  var mx = 0, my = 0, tx = 0, ty = 0, amp = 0, ampTarget = 0, scrollY = 0, running = true, idleTimer;
  var STEP = 0.16, MIN = -1.28, EVERY = 5;
  var COLOR = '139,163,199';

  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cell = W < 700 ? 16 : 12;
    cols = Math.ceil(W / cell) + 1; rows = Math.ceil(H / cell) + 1;
    field = new Float32Array((cols + 1) * (rows + 1));
    draw(performance.now());
  }

  function draw(now) {
    var t = now * 0.000025, off = scrollY * 0.15, n = cols + 1, c, r, k;
    var bump = amp * 0.55;
    for (r = 0; r <= rows; r++) {
      for (c = 0; c <= cols; c++) {
        var x = c * cell, y = r * cell;
        var v = noise(x * 0.0021, (y + off) * 0.0021, t);
        if (bump > 0.001) {
          var dx = x - mx, dy = y - my;
          v += bump * Math.exp(-(dx * dx + dy * dy) / 52000);
        }
        field[r * n + c] = v;
      }
    }

    var minor = new Path2D(), major = new Path2D();
    for (r = 0; r < rows; r++) {
      for (c = 0; c < cols; c++) {
        var a = field[r * n + c], b = field[r * n + c + 1], d = field[(r + 1) * n + c], e = field[(r + 1) * n + c + 1];
        var lo = Math.min(a, b, d, e), hi = Math.max(a, b, d, e);
        var k0 = Math.ceil((lo - MIN) / STEP), k1 = Math.floor((hi - MIN) / STEP);
        if (k1 < k0) continue;
        var x0 = c * cell, y0 = r * cell;
        for (k = k0; k <= k1; k++) {
          var L = MIN + k * STEP, path = (k % EVERY === 0) ? major : minor;
          var idx = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (e > L ? 2 : 0) | (d > L ? 1 : 0);
          if (idx === 0 || idx === 15) continue;
          var tX = x0 + cell * (L - a) / (b - a), rY = y0 + cell * (L - b) / (e - b),
              bX = x0 + cell * (L - d) / (e - d), lY = y0 + cell * (L - a) / (d - a);
          switch (idx) {
            case 1: case 14: path.moveTo(x0, lY); path.lineTo(bX, y0 + cell); break;
            case 2: case 13: path.moveTo(bX, y0 + cell); path.lineTo(x0 + cell, rY); break;
            case 3: case 12: path.moveTo(x0, lY); path.lineTo(x0 + cell, rY); break;
            case 4: case 11: path.moveTo(tX, y0); path.lineTo(x0 + cell, rY); break;
            case 6: case 9: path.moveTo(tX, y0); path.lineTo(bX, y0 + cell); break;
            case 7: case 8: path.moveTo(x0, lY); path.lineTo(tX, y0); break;
            case 5: path.moveTo(x0, lY); path.lineTo(tX, y0); path.moveTo(bX, y0 + cell); path.lineTo(x0 + cell, rY); break;
            case 10: path.moveTo(x0, lY); path.lineTo(bX, y0 + cell); path.moveTo(tX, y0); path.lineTo(x0 + cell, rY); break;
          }
        }
      }
    }
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(' + COLOR + ',.26)'; ctx.stroke(minor);
    ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(' + COLOR + ',.5)'; ctx.stroke(major);
  }

  function frame(now) {
    if (!running) return;
    mx += (tx - mx) * 0.1; my += (ty - my) * 0.1;
    amp += (ampTarget - amp) * 0.05;
    draw(now);
    requestAnimationFrame(frame);
  }

  function wake() {
    ampTarget = 1;
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function () { ampTarget = 0; }, 2200);
  }

  window.addEventListener('resize', function () { clearTimeout(size.t); size.t = setTimeout(size, 120); });
  window.addEventListener('scroll', function () { scrollY = window.pageYOffset; if (reduce) draw(performance.now()); }, { passive: true });
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    if (amp < 0.02 && ampTarget === 0) { mx = tx = e.clientX; my = ty = e.clientY; }
    tx = e.clientX; ty = e.clientY;
    if (!reduce) wake();
  }, { passive: true });
  document.addEventListener('visibilitychange', function () {
    running = !document.hidden;
    if (running && !reduce) requestAnimationFrame(frame);
  });

  size();
  if (!reduce) requestAnimationFrame(frame);
})();

(() => {
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
      nav.classList.toggle('is-open', open);
    });
    nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Abrir menú');
      nav.classList.remove('is-open');
    }));
  }
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
})();
