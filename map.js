// Page 2 : carte de la pluie prévue sur 4 h autour de la maison.
// Données : Open-Meteo (modèle Météo-France AROME) sur une grille de points.
// Fond : tuiles CARTO « dark » (OpenStreetMap). Rien n'est installé, tout est ici.
(function () {
  "use strict";

  // ---- Réglages ----
  var GRID = 12;                 // 12 × 12 points = 144 appels par actualisation
  var MAP_REFRESH_MIN = 30;      // ~7 000 appels/jour, sous la limite gratuite de 10 000
  var FRAMES = 16;               // 16 × 15 min = 4 h
  var VIEW_DEG = 0.6;            // largeur minimale de la vue (~45 km)
  var AUTO_ROTATE = true;        // alterne les pages quand de la pluie est prévue
  var SHOW_MAIN_S = 45, SHOW_MAP_S = 20;
  var HOME_LABEL = "Saint-Martin";

  var PI = Math.PI;
  function $(id) { return document.getElementById(id); }

  // ---- Projection Web Mercator ----
  function scale(z) { return 256 * Math.pow(2, z); }
  function wx(lon, z) { return (lon + 180) / 360 * scale(z); }
  function wy(lat, z) { var s = Math.sin(lat * PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * PI)) * scale(z); }
  function lonOf(x, z) { return x / scale(z) * 360 - 180; }
  function latOf(y, z) { var n = PI * (1 - 2 * y / scale(z)); return Math.atan((Math.exp(n) - Math.exp(-n)) / 2) * 180 / PI; }

  var view = null;   // { z, W, H, x0, y0, lonW, lonE, latN, latS }
  var grid = null;   // { lats[], lons[], times[], vals[frame][j*GRID+i] mm/h }
  var frames = [];   // ImageData par pas de temps
  var homeSeries = [];
  var frame = 0, timer = null, lastFetch = 0;

  function layout() {
    var W = window.innerWidth, H = window.innerHeight;
    var z = Math.floor(Math.log(W * 360 / (256 * VIEW_DEG)) / Math.LN2);
    z = Math.max(8, Math.min(12, z));
    var cx = wx(LON, z), cy = wy(LAT, z);
    var x0 = cx - W / 2, y0 = cy - H / 2;
    var v = { z: z, W: W, H: H, x0: x0, y0: y0,
      lonW: lonOf(x0, z), lonE: lonOf(x0 + W, z), latN: latOf(y0, z), latS: latOf(y0 + H, z) };
    var changed = !view || view.z !== v.z || view.W !== W || view.H !== H;
    view = v;
    return changed;
  }

  function drawBase() {
    var v = view, t = $("tiles"), html = "";
    var retina = (window.devicePixelRatio || 1) > 1 ? "@2x" : "";
    var tx0 = Math.floor(v.x0 / 256), tx1 = Math.floor((v.x0 + v.W) / 256);
    var ty0 = Math.floor(v.y0 / 256), ty1 = Math.floor((v.y0 + v.H) / 256);
    for (var tx = tx0; tx <= tx1; tx++) for (var ty = ty0; ty <= ty1; ty++) {
      var sub = "abcd".charAt((tx + ty) & 3);
      html += '<img alt="" src="https://' + sub + '.basemaps.cartocdn.com/dark_all/' + v.z + '/' + tx + '/' + ty + retina + '.png" ' +
        'style="left:' + Math.round(tx * 256 - v.x0) + 'px;top:' + Math.round(ty * 256 - v.y0) + 'px">';
    }
    t.innerHTML = html;

    // repère maison + cercles 5 et 10 km
    var hx = wx(LON, v.z) - v.x0, hy = wy(LAT, v.z) - v.y0;
    var mpp = 156543.03 * Math.cos(LAT * PI / 180) / Math.pow(2, v.z);
    var o = "";
    [5, 10].forEach(function (km) {
      var r = km * 1000 / mpp;
      o += '<div class="ring" style="left:' + (hx - r) + 'px;top:' + (hy - r) + 'px;width:' + 2 * r + 'px;height:' + 2 * r + 'px"><span>' + km + ' km</span></div>';
    });
    o += '<div class="home" style="left:' + hx + 'px;top:' + hy + 'px"><b>' + HOME_LABEL + '</b></div>';
    $("overlay").innerHTML = o;
  }

  // ---- Données ----
  function gridPoints() {
    var v = view, mLon = (v.lonE - v.lonW) * .04, mLat = (v.latN - v.latS) * .04;
    var lons = [], lats = [];
    for (var j = 0; j < GRID; j++) lats.push(v.latN + mLat - j * (v.latN - v.latS + 2 * mLat) / (GRID - 1));
    for (var i = 0; i < GRID; i++) lons.push(v.lonW - mLon + i * (v.lonE - v.lonW + 2 * mLon) / (GRID - 1));
    return { lats: lats, lons: lons };
  }

  function url(g, withModel) {
    var la = [], lo = [];
    for (var j = 0; j < GRID; j++) for (var i = 0; i < GRID; i++) { la.push(g.lats[j].toFixed(3)); lo.push(g.lons[i].toFixed(3)); }
    return "https://api.open-meteo.com/v1/forecast?latitude=" + la.join(",") + "&longitude=" + lo.join(",") +
      "&minutely_15=precipitation&forecast_minutely_15=" + (FRAMES + 4) + "&timezone=Europe%2FParis" +
      (withModel ? "&models=meteofrance_seamless" : "");
  }

  function fetchGrid() {
    var g = gridPoints();
    function get(withModel) {
      return fetch(url(g, withModel), { cache: "no-store" }).then(function (r) {
        if (!r.ok) { if (withModel) return get(false); throw new Error("HTTP " + r.status); }
        return r.json();
      });
    }
    return get(true).then(function (arr) {
      if (!arr.length) arr = [arr];
      var times = arr[0].minutely_15.time, now = Date.now(), k0 = 0;
      for (var k = 0; k < times.length; k++) { if (new Date(times[k]).getTime() <= now) k0 = k; else break; }
      var vals = [];
      for (var f = 0; f < FRAMES; f++) {
        var row = [];
        for (var p = 0; p < arr.length; p++) row.push(((arr[p].minutely_15.precipitation[k0 + f]) || 0) * 4);  // mm/15 min → mm/h
        vals.push(row);
      }
      g.times = times.slice(k0, k0 + FRAMES);
      g.vals = vals;
      grid = g;
      lastFetch = Date.now();
      try { localStorage.setItem("meteo-map", JSON.stringify(grid)); } catch (e) {}
    });
  }

  // ---- Rendu de la pluie ----
  var STOPS = [ // mm/h, r, g, b, alpha
    [0.1, 140, 200, 240, 0], [0.4, 140, 200, 240, 150], [1.5, 47, 134, 214, 190],
    [4, 47, 134, 214, 210], [6, 242, 201, 76, 220], [10, 242, 201, 76, 230], [15, 224, 83, 61, 235]
  ];
  function color(v) {
    if (v < STOPS[0][0]) return null;
    for (var i = 1; i < STOPS.length; i++) {
      if (v <= STOPS[i][0]) {
        var a = STOPS[i - 1], b = STOPS[i], t = (v - a[0]) / (b[0] - a[0]);
        return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t, a[4] + (b[4] - a[4]) * t];
      }
    }
    var l = STOPS[STOPS.length - 1]; return [l[1], l[2], l[3], l[4]];
  }

  // interpolation bilinéaire de la grille vers un petit canevas, agrandi en douceur par le navigateur
  function buildFrames() {
    var v = view, cv = $("rainCanvas");
    var w = Math.ceil(v.W / 4), h = Math.ceil(v.H / 4);
    cv.width = w; cv.height = h;
    var ctx = cv.getContext("2d");
    var la = grid.lats, lo = grid.lons, n = GRID - 1;
    var idx = new Int32Array(w * h), fx = new Float32Array(w * h), fy = new Float32Array(w * h);
    for (var py = 0; py < h; py++) {
      var lat = latOf(v.y0 + py * 4 + 2, v.z);
      var gy = (la[0] - lat) / (la[0] - la[n]) * n; gy = Math.max(0, Math.min(n - 0.0001, gy));
      for (var px = 0; px < w; px++) {
        var lon = lonOf(v.x0 + px * 4 + 2, v.z);
        var gx = (lon - lo[0]) / (lo[n] - lo[0]) * n; gx = Math.max(0, Math.min(n - 0.0001, gx));
        var q = py * w + px, i = Math.floor(gx), j = Math.floor(gy);
        idx[q] = j * GRID + i; fx[q] = gx - i; fy[q] = gy - j;
      }
    }
    frames = []; homeSeries = [];
    var hgx = (LON - lo[0]) / (lo[n] - lo[0]) * n, hgy = (la[0] - LAT) / (la[0] - la[n]) * n;
    for (var f = 0; f < grid.vals.length; f++) {
      var vals = grid.vals[f], img = ctx.createImageData(w, h), d = img.data;
      for (var q2 = 0; q2 < w * h; q2++) {
        var b = idx[q2], tx = fx[q2], ty = fy[q2];
        var val = vals[b] * (1 - tx) * (1 - ty) + vals[b + 1] * tx * (1 - ty) + vals[b + GRID] * (1 - tx) * ty + vals[b + GRID + 1] * tx * ty;
        var c = color(val);
        if (c) { var o = q2 * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = c[3]; }
      }
      frames.push(img);
      var i0 = Math.floor(hgx), j0 = Math.floor(hgy), ax = hgx - i0, ay = hgy - j0, bb = j0 * GRID + i0;
      homeSeries.push(vals[bb] * (1 - ax) * (1 - ay) + vals[bb + 1] * ax * (1 - ay) + vals[bb + GRID] * (1 - ax) * ay + vals[bb + GRID + 1] * ax * ay);
    }
    // frise
    var max = Math.max(2, Math.max.apply(null, homeSeries)), tl = "";
    homeSeries.forEach(function (s) { tl += '<div class="' + (s >= 0.1 ? "wet" : "") + '" style="height:' + Math.max(6, s / max * 100) + '%"></div>'; });
    $("timeline").innerHTML = tl;
    var t = grid.times, hh = function (x) { return x.slice(11, 13) + "h" + x.slice(14, 16); };
    $("tlTicks").innerHTML = "<span>" + hh(t[0]) + "</span><span>" + hh(t[4]) + "</span><span>" + hh(t[8]) + "</span><span>" + hh(t[12]) + "</span><span>" + hh(t[t.length - 1]) + "</span>";
    $("mapMsg").style.display = "none";
  }

  function intensity(v) {
    if (v < 0.1) return "pas de pluie ici";
    if (v < 1.5) return "pluie faible ici";
    if (v < 6) return "pluie modérée ici";
    if (v < 15) return "forte pluie ici";
    return "très forte pluie ici";
  }

  function show(f) {
    if (!frames.length) return;
    frame = f;
    $("rainCanvas").getContext("2d").putImageData(frames[f], 0, 0);
    var t = grid.times[f];
    $("mapTime").textContent = t.slice(11, 13) + "h" + t.slice(14, 16);
    $("mapSub").textContent = (f === 0 ? "Maintenant" : "Dans " + (f * 15 >= 60 ? Math.floor(f * 15 / 60) + " h " + (f * 15 % 60 ? f * 15 % 60 + " min" : "") : f * 15 + " min")) +
      " · " + intensity(homeSeries[f]) + (anyRain() ? "" : " · aucune pluie prévue sur la carte");
    var bars = $("timeline").children;
    for (var i = 0; i < bars.length; i++) bars[i].classList.toggle("on", i === f);
  }

  function anyRain() {
    if (!grid) return false;
    for (var f = 0; f < grid.vals.length; f++) for (var p = 0; p < grid.vals[f].length; p++) if (grid.vals[f][p] >= 0.2) return true;
    return false;
  }

  function play() {
    stop();
    var next = function () {
      var f = (frame + 1) % FRAMES;
      show(f);
      timer = setTimeout(next, f === FRAMES - 1 ? 2200 : f === 0 ? 1200 : 550);
    };
    show(0);
    timer = setTimeout(next, 1200);
  }
  function stop() { if (timer) clearTimeout(timer); timer = null; }

  var loading = null;
  function refresh() {
    if (loading) return loading;
    return loading = fetchGrid().then(function () { buildFrames(); if (page === 1) play(); else show(0); })
      .catch(function () {
        if (!grid) { try { grid = JSON.parse(localStorage.getItem("meteo-map")); } catch (e) {} if (grid) buildFrames(); }
        if (!grid) $("mapMsg").textContent = "Carte indisponible (pas de connexion)";
      }).then(function () { loading = null; });
  }

  // ---- Navigation entre pages ----
  var page = 0, manualUntil = 0, pageSince = Date.now();
  function goTo(p, manual) {
    page = p; pageSince = Date.now();
    $("pages").classList.toggle("p2", p === 1);
    var dots = $("dots").children;
    for (var i = 0; i < dots.length; i++) dots[i].classList.toggle("on", i === p);
    if (manual) manualUntil = Date.now() + 3 * 60 * 1000;
    if (p === 1) { if (Date.now() - lastFetch > MAP_REFRESH_MIN * 60 * 1000) refresh(); play(); } else stop();
  }
  var sx = null;
  document.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; }, { passive: true });
  document.addEventListener("touchend", function (e) {
    if (sx === null) return;
    var dx = e.changedTouches[0].clientX - sx; sx = null;
    if (dx < -50 && page === 0) goTo(1, true);
    else if (dx > 50 && page === 1) goTo(0, true);
  });
  $("dots").addEventListener("click", function () { goTo(page ? 0 : 1, true); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") goTo(1, true);
    if (e.key === "ArrowLeft") goTo(0, true);
  });

  // rotation automatique : seulement si de la pluie est prévue sur la carte
  setInterval(function () {
    if (Date.now() < manualUntil) return;
    var s = (Date.now() - pageSince) / 1000;
    if (page === 0 && AUTO_ROTATE && anyRain() && s >= SHOW_MAIN_S) goTo(1);
    else if (page === 1 && s >= (anyRain() && AUTO_ROTATE ? SHOW_MAP_S : 0)) goTo(0);
  }, 1000);

  var rt = null;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { if (layout()) { drawBase(); refresh(); } }, 800);
  });

  layout(); drawBase();
  if (location.hash === "#carte") goTo(1, true);
  refresh();
  setInterval(refresh, MAP_REFRESH_MIN * 60 * 1000);
})();
