(function () {
  var root = document.documentElement;
  var button = document.querySelector('.theme-toggle');

  function currentTheme() {
    if (root.dataset.theme) return root.dataset.theme;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function label() {
    var next = currentTheme() === 'dark' ? 'light' : 'dark';
    button.setAttribute('aria-label', 'Switch to ' + next + ' theme');
  }

  if (button) {
    label();
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', label);
    button.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      try { localStorage.setItem('theme', next); } catch (e) {}
      label();
    });
  }

  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  var map = document.querySelector('.story-map');
  if (map) {
    var svg = map.querySelector('.story-road');
    var grad = svg && svg.querySelector('#story-road-grad');
    var edgePath = svg && svg.querySelector('.story-road__edge');
    var surfacePath = svg && svg.querySelector('.story-road__surface');
    var guidePath = svg && svg.querySelector('.story-road__guide');
    var progressPath = svg && svg.querySelector('.story-road__progress');
    var chapters = Array.prototype.slice.call(map.querySelectorAll('.story-chapter'));
    var pins = chapters.map(function (ch) { return ch.querySelector('.story-pin'); });

    if (svg && edgePath && surfacePath && guidePath && progressPath && pins.length >= 2) {
      var SVG_NS = 'http://www.w3.org/2000/svg';
      var probe = document.createElementNS(SVG_NS, 'path');
      var reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)');

      var pinYs = [];
      var cumLens = [];
      var totalLen = 0;
      var scrollRaf = 0;
      var drawRaf = 0;

      function segmentD(p, q) {
        if (Math.abs(q[0] - p[0]) < 2) {
          return ' L' + q[0].toFixed(1) + ' ' + q[1].toFixed(1);
        }
        var c = (q[1] - p[1]) * 0.52;
        return ' C' + p[0].toFixed(1) + ' ' + (p[1] + c).toFixed(1) + ' '
          + q[0].toFixed(1) + ' ' + (q[1] - c).toFixed(1) + ' '
          + q[0].toFixed(1) + ' ' + q[1].toFixed(1);
      }

      function updateProgress() {
        scrollRaf = 0;
        if (!pinYs.length || !totalLen) return;

        if (reducedMq.matches) {
          progressPath.style.strokeDasharray = 'none';
          progressPath.style.strokeDashoffset = '0';
          for (var r = 0; r < chapters.length; r++) chapters[r].classList.add('is-reached');
          return;
        }

        var box = map.getBoundingClientRect();
        var vh = window.innerHeight || document.documentElement.clientHeight;
        var atBottom = window.scrollY + vh >= document.documentElement.scrollHeight - 24;
        var focalY = atBottom ? Infinity : vh * 0.64 - box.top;

        var drawn = 0;
        var last = pinYs.length - 1;

        if (focalY <= pinYs[0]) {
          drawn = 0;
        } else if (focalY >= pinYs[last]) {
          drawn = totalLen;
        } else {
          for (var i = 0; i < last; i++) {
            if (focalY >= pinYs[i] && focalY <= pinYs[i + 1]) {
              var span = pinYs[i + 1] - pinYs[i];
              var t = span > 0 ? (focalY - pinYs[i]) / span : 1;
              drawn = cumLens[i] + t * (cumLens[i + 1] - cumLens[i]);
              break;
            }
          }
        }

        progressPath.style.strokeDasharray = totalLen.toFixed(1);
        progressPath.style.strokeDashoffset = Math.max(0, totalLen - drawn).toFixed(1);

        var entered = box.top < vh * 0.85;
        for (var j = 0; j < chapters.length; j++) {
          var reached = j === 0 ? (entered || focalY >= pinYs[0]) : (focalY >= pinYs[j] - 4);
          chapters[j].classList.toggle('is-reached', reached);
        }
      }

      function draw() {
        drawRaf = 0;
        var box = map.getBoundingClientRect();
        if (box.width < 1 || box.height < 1) return;

        svg.setAttribute('viewBox', '0 0 ' + box.width.toFixed(1) + ' ' + box.height.toFixed(1));

        var pts = [];
        for (var i = 0; i < pins.length; i++) {
          if (!pins[i]) return;
          var r = pins[i].getBoundingClientRect();
          pts.push([r.left - box.left + r.width / 2, r.top - box.top + r.height / 2]);
        }

        var d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
        pinYs = [pts[0][1]];
        cumLens = [0];
        var acc = 0;

        for (var k = 1; k < pts.length; k++) {
          var seg = segmentD(pts[k - 1], pts[k]);
          d += seg;
          probe.setAttribute('d', 'M' + pts[k - 1][0].toFixed(1) + ' ' + pts[k - 1][1].toFixed(1) + seg);
          acc += probe.getTotalLength();
          pinYs.push(pts[k][1]);
          cumLens.push(acc);
        }

        edgePath.setAttribute('d', d);
        surfacePath.setAttribute('d', d);
        guidePath.setAttribute('d', d);
        progressPath.setAttribute('d', d);

        if (grad) {
          grad.setAttribute('x1', '0');
          grad.setAttribute('y1', pts[0][1].toFixed(1));
          grad.setAttribute('x2', '0');
          grad.setAttribute('y2', pts[pts.length - 1][1].toFixed(1));
        }

        totalLen = progressPath.getTotalLength();
        if (cumLens.length) cumLens[cumLens.length - 1] = totalLen;

        map.classList.add('story-map--ready');
        updateProgress();
      }

      function scheduleDraw() {
        if (!drawRaf) drawRaf = window.requestAnimationFrame(draw);
      }

      function scheduleScroll() {
        if (!scrollRaf) scrollRaf = window.requestAnimationFrame(updateProgress);
      }

      draw();
      window.addEventListener('scroll', scheduleScroll, { passive: true });
      window.addEventListener('resize', scheduleDraw, { passive: true });
      window.addEventListener('load', scheduleDraw);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleDraw);

      if (window.ResizeObserver) {
        new ResizeObserver(scheduleDraw).observe(map);
      }

      if (reducedMq.addEventListener) {
        reducedMq.addEventListener('change', updateProgress);
      } else if (reducedMq.addListener) {
        reducedMq.addListener(updateProgress);
      }
    }
  }

  var ps = document.querySelector('.pslider');
  if (ps) {
    var track = ps.querySelector('.pslider__track');
    var slides = ps.querySelectorAll('.pslide');
    var dots = ps.querySelectorAll('.pslider__dot');
    var prevB = ps.querySelector('[data-dir="-1"]');
    var nextB = ps.querySelector('[data-dir="1"]');
    function index() { return Math.round(track.scrollLeft / Math.max(1, slides[0].getBoundingClientRect().width + 20)); }
    function go(i) {
      i = Math.max(0, Math.min(slides.length - 1, i));
      var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      track.scrollTo({ left: slides[i].offsetLeft - track.offsetLeft, behavior: reduce ? 'auto' : 'smooth' });
    }
    function sync() {
      var i = index();
      dots.forEach(function (d, k) { if (k === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
      prevB.disabled = i <= 0;
      nextB.disabled = i >= slides.length - 1;
    }
    prevB.addEventListener('click', function () { go(index() - 1); });
    nextB.addEventListener('click', function () { go(index() + 1); });
    dots.forEach(function (d, k) { d.addEventListener('click', function () { go(k); }); });
    track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(index() + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(index() - 1); }
    });
    track.addEventListener('scroll', function () { window.requestAnimationFrame(sync); }, { passive: true });
    window.addEventListener('resize', sync);
    sync();
  }
})();
