/* camions-auto.js — 30/12/2026 — mode « Auto » de la carte du dispatch (« Organiser sur la carte »).
   Cobey : « T'as pas une meilleure solution, une première proposition pour qu'on puisse faire une dispatch facilement ? », « s'il veut faire en
   mode manuel ou en mode auto […] ça ne mélange pas », et la façon de faire d'Abdoulaye : « il prend les clients du 91, après il remonte aux
   clients les plus proches pour arriver […] et après il met l'heure, et après il ajuste ».
   L'appli propose : qui va dans quel camion, l'ordre des arrêts (Émerainville → Mitry-Mory, de proche en proche) et les heures (1er client à 8h).
   C'est un BROUILLON : rien n'est écrit avant « Utiliser cette proposition ». Les clients déjà placés à la main ne changent ni de camion, ni
   d'ordre, ni d'heure ; seuls ceux qui restent sont proposés. Les fûts (livraisons) ne sont pas concernés : ils se placent en manuel.
   Distances à vol d'oiseau × 1,3 : ni bouchons, ni place dans le camion, ni disponibilité des clients. */
(function(){
  var DEPART = [48.8130, 2.6230], ARRIVEE = [48.9906, 2.6153];   // Émerainville, Mitry-Mory
  var H0 = 480, PAS = 30, ARRET = 20, FIN = 1350;                 // 8h00 ; rien après 22h30 ; 30 min au moins entre deux clients ; 20 min sur place
  var COUL = ['#0d47a1', '#e65100', '#6b21a8', '#1a7a40', '#c0392b', '#00838f', '#4a148c', '#f57f17'];   // comme _confirmerAddTruck
  var MAXI = 8;

  function km(a, b){ var x = (a[1] - b[1]) * 111.3 * Math.cos((a[0] + b[0]) * Math.PI / 360), y = (a[0] - b[0]) * 110.6; return Math.sqrt(x * x + y * y) * 1.3; }
  function route(kmR){ return 4 + kmR * 1.5; }                    // minutes
  function txt(m){ m = Math.round(m); return ('0' + Math.floor(m / 60) % 24).slice(-2) + 'h' + ('0' + m % 60).slice(-2); }
  function min(h){ var m = /^(\d{1,2})[h:](\d{2})$/.exec(String(h || '')); return m ? +m[1] * 60 + +m[2] : null; }

  /* ---------- le calcul (aucun accès à l'écran : testable seul) ----------
     pts : { id: [lat, lng] } ; libres : ids à placer ; camions : [{ fixes: [ids dans l'ordre] }] → [[ids], …] */
  function calculer(pts, libres, camions){
    var K = camions.length, fixe = {}; camions.forEach(function(c){ c.fixes.forEach(function(i){ fixe[i] = 1; }); });
    var total = libres.length + Object.keys(fixe).length, moy = total / K, marge = Math.max(1, moy * 0.12);
    var D = {}, d = function(a, b){ var k = a + '|' + b; if(D[k] === undefined) D[k] = D[b + '|' + a] = km(a === '<' ? DEPART : a === '>' ? ARRIVEE : pts[a], b === '<' ? DEPART : b === '>' ? ARRIVEE : pts[b]); return D[k]; };
    var peine = function(n){ var e = Math.max(0, Math.abs(n - moy) - marge); return 6 * e * e; };   // équilibre : en km « virtuels »
    var lg = function(r){ var s = 0, p = '<'; r.forEach(function(i){ s += d(p, i); p = i; }); return r.length ? s + d(p, '>') : 0; };
    var cout = function(R){ return R.reduce(function(s, r){ return s + lg(r) + peine(r.length); }, 0); };
    var meilleure = function(r, i){   // où glisser i dans la route r
      var b = { c: Infinity, p: 0 };
      if(!r.length) return { c: d('<', i) + d(i, '>'), p: 0 };
      for(var p = 0; p <= r.length; p++){ var a = p ? r[p - 1] : '<', z = p < r.length ? r[p] : '>', c = d(a, i) + d(i, z) - d(a, z); if(c < b.c) b = { c: c, p: p }; }
      return b;
    };
    var deuxOpt = function(r){
      for(var tours = 0, mieux = true; mieux && tours < 60; tours++){ mieux = false;
        for(var i = 0; i < r.length - 1; i++) for(var j = i + 1, nf = fixe[r[i]] ? 1 : 0; j < r.length; j++){
          nf += fixe[r[j]] ? 1 : 0; if(nf > 1) break;   // l'ordre des clients déjà placés ne bouge pas
          var a = i ? r[i - 1] : '<', z = j < r.length - 1 ? r[j + 1] : '>';
          if(d(a, r[j]) + d(r[i], z) < d(a, r[i]) + d(r[j], z) - 1e-6){ r.splice.apply(r, [i, j - i + 1].concat(r.slice(i, j + 1).reverse())); mieux = true; nf = 9; }
        } }
      return r;
    };
    var ameliorer = function(R){
      for(var tours = 0, mieux = true; mieux && tours < 40; tours++){ mieux = false;
        R.forEach(deuxOpt);
        // déplacer un client
        libres.forEach(function(i){
          var k = -1; R.some(function(r, x){ if(r.indexOf(i) !== -1){ k = x; return true; } });
          var r = R[k], avant = lg(r) + peine(r.length), sans = r.filter(function(x){ return x !== i; });
          var gain = avant - lg(sans) - peine(sans.length), b = null;
          R.forEach(function(t, x){ var base = x === k ? sans : t, m = meilleure(base, i), c = m.c + peine(base.length + 1) - peine(base.length); if(!b || c < b.c - 1e-9) b = { c: c, x: x, p: m.p }; });
          if(b.c < gain - 1e-6){ R[k] = sans; var n = (b.x === k ? sans : R[b.x]).slice(); n.splice(b.p, 0, i); R[b.x] = n; mieux = true; }
        });
        // échanger deux clients de camions différents
        for(var a = 0; a < R.length; a++) for(var z = a + 1; z < R.length; z++){
          var ca = lg(R[a]), cz = lg(R[z]), fait = false;
          for(var p = 0; p < R[a].length && !fait; p++) for(var q = 0; q < R[z].length && !fait; q++){
            var i = R[a][p], j = R[z][q]; if(fixe[i] || fixe[j]) continue;
            var A = R[a].filter(function(x){ return x !== i; }), Z = R[z].filter(function(x){ return x !== j; });
            var ma = meilleure(A, j), mz = meilleure(Z, i);
            if(lg(A) + ma.c + lg(Z) + mz.c < ca + cz - 1e-6){ A.splice(ma.p, 0, j); Z.splice(mz.p, 0, i); R[a] = A; R[z] = Z; fait = mieux = true; }
          }
        } }
      return R;
    };
    var graine = 7, hasard = function(){ graine = (graine * 16807) % 2147483647; return graine / 2147483647; };   // toujours le même résultat pour les mêmes clients
    var top = null, essais = total > 45 ? 6 : 10;
    for(var e = 0; e < essais; e++){
      var R = camions.map(function(c){ return c.fixes.slice(); }), reste = libres.slice(), germes = Object.keys(fixe);
      R.forEach(function(r, x){   // chaque camion vide part d'un secteur éloigné des autres
        if(r.length || !reste.length) return;
        var b = null; reste.forEach(function(i){ var s = germes.length ? Math.min.apply(null, germes.map(function(g){ return d(g, i); })) : hasard() * 100; s *= 0.7 + 0.6 * hasard(); if(!b || s > b.s) b = { s: s, i: i }; });
        R[x] = [b.i]; germes.push(b.i); reste.splice(reste.indexOf(b.i), 1);
      });
      reste.map(function(i){ return [hasard(), i]; }).sort(function(a, b){ return a[0] - b[0]; }).forEach(function(q){
        var b = null; R.forEach(function(r, x){ var m = meilleure(r, q[1]), c = m.c + peine(r.length + 1) - peine(r.length); if(!b || c < b.c) b = { c: c, x: x, p: m.p }; });
        R[b.x].splice(b.p, 0, q[1]);
      });
      ameliorer(R); var c = cout(R); if(!top || c < top.c - 1e-6) top = { c: c, R: R };
    }
    return top ? top.R : [];
  }
  /* Les heures d'une route. fixes : { id: heure déjà mise } (jamais modifiée). → { id: 'HHhMM' } pour les nouveaux seulement. */
  function heures(pts, r, fixes, poses){
    var P = function(i){ return pts[i]; }, inter = function(a, b){ var t = !P(a) || !P(b) ? PAS : Math.max(PAS, ARRET + route(km(P(a), P(b)))); return Math.ceil(t / 15 - 0.01) * 15; };
    var t = r.map(function(i){ return min(fixes[i]); }), ancres = []; t.forEach(function(v, x){ if(v !== null) ancres.push(x); });
    var x, y;
    if(!ancres.length){ t[0] = H0; ancres = [0]; }
    for(x = ancres[0] - 1; x >= 0; x--) t[x] = t[x + 1] - inter(r[x], r[x + 1]);                       // avant la première heure posée
    if(t[0] < H0 && t[ancres[0]] > H0) for(x = 0; x < ancres[0]; x++) t[x] = H0 + (t[ancres[0]] - H0) * x / ancres[0];
    for(var a = 0; a < ancres.length; a++){
      var de = ancres[a], fin = a + 1 < ancres.length ? ancres[a + 1] : r.length;
      for(x = de + 1; x < fin; x++) t[x] = t[x - 1] + inter(r[x - 1], r[x]);
      if(fin < r.length && fin > de + 1 && t[fin - 1] + PAS / 2 > t[fin]) for(y = de + 1; y < fin; y++) t[y] = t[de] + (t[fin] - t[de]) * (y - de) / (fin - de);
    }
    var pris = {}, out = {}; r.forEach(function(i){ if(min(fixes[i]) !== null) pris[min(fixes[i])] = 1; });
    r.forEach(function(i, n){ if(!poses[i]) return; var v = Math.max(300, Math.round(t[n] / 5) * 5); while(pris[v]) v++; pris[v] = 1; out[i] = v > FIN ? '' : txt(v); });   // deux clients n'ont jamais la même heure
    return out;
  }
  window._camionsAuto = { calculer: calculer, heures: heures, km: km };

  /* ---------- écran ---------- */
  var S = null, garde = null, couche = null, attente = null;   // S : brouillon affiché ; garde : dernier brouillon de la collecte
  function $(i){ return document.getElementById(i); }
  function e(t){ return _esc(t); }
  function col(){ return (collectes || []).filter(function(c){ return c && c.id === currentCollecteId; })[0] || null; }
  function possible(){ var c = col(); return !!c && c.type !== 'futs' && String(c.id).indexOf('liv_') !== 0 && !isLocked(); }
  window._cdAutoActif = function(){ return !!S; };
  window._cdAutoInit = function(){
    S = null; couche = null; clearTimeout(attente);
    var m = $('carte-mode'); if(!m || !possible()) return;
    m.innerHTML = '<button type="button" class="on" onclick="cdAutoFermer()">✋ Manuel</button><button type="button" onclick="cdAutoOuvrir()">✨ Auto</button>';
  };
  function mode(auto){
    var b = $('carte-mode'); if(b) [].forEach.call(b.children, function(x, i){ x.classList.toggle('on', (i === 1) === auto); });
    if($('carte-bas')) $('carte-bas').style.display = auto ? 'none' : '';
    if($('carte-filtres')) $('carte-filtres').style.display = auto ? 'none' : 'flex';
    if($('dep-cd-leg')) $('dep-cd-leg').style.display = auto ? 'none' : 'flex';
    if($('carte-auto')) $('carte-auto').style.display = auto ? '' : 'none';
  }
  // Ce qu'il y a dans la collecte maintenant
  function etat(){
    var cls = getClients(), asgn = getAssigned(), trks = getTrucks(), o = { pts: {}, libres: [], perdus: [], camions: [] };
    Object.keys(cls).forEach(function(id){ var m = _mapMarkers[id]; if(m){ var p = m.getLatLng(); o.pts[id] = [p.lat, p.lng]; }
      if(asgn[id] && trks[asgn[id]]) return; if(m) o.libres.push(id); else o.perdus.push(id); });
    Object.keys(trks).forEach(function(k){ var t = trks[k]; o.camions.push({ k: k, nom: t.name || k, externe: !!t.externe, code: t.codeExterne || '', ville: t.villeDepart || '', commence: [t.validated, t.refused, t.chauffeurStatuts].some(function(x){ return !!x && Object.keys(x).length > 0; }), coul: getTc(k).color, tous: (t.clients || []).slice(), fixes: (t.clients || []).filter(function(i){ return o.pts[i]; }), h: Object.assign({}, t.hours || {}) }); });
    o.libres.sort(); o.sig = currentCollecteId + '#' + o.libres.join() + '#' + o.camions.map(function(c){ return c.k + ':' + c.nom + ':' + c.tous.join() + JSON.stringify(c.h); }).join('/');
    return o;
  }
  window.cdAutoOuvrir = function(){
    if(S || !_mapInstance) return;
    _mapSelection = []; _cdFocus = null; try{ _rafraichirCarte(); }catch(x){}
    S = { vue: null }; mode(true);
    cacher(); attendre();
  };
  function attendre(K0){   // les adresses se chargent encore
    if(!S) return;
    if(!_cdGeoFini && Object.keys(getClients()).length){ $('carte-auto').innerHTML = '<div class="cd-vide">📍 Je cherche les adresses des clients…</div>'; attente = setTimeout(function(){ attendre(K0); }, 300); return; }
    cacher();
    var E = etat();
    if(garde && garde.E.sig === E.sig){ S = garde; S.vue = null; dessiner(true); return; }
    var pleins = E.camions.filter(function(c){ return c.tous.length; }).length;
    S = { E: E, mini: Math.max(1, pleins), vue: null };
    if(!E.libres.length){ dessiner(true); return; }
    lancer(K0 || Math.max(E.camions.length, Math.ceil(Object.keys(E.pts).length / 20)));
  }
  function lancer(K){
    var E = S.E; K = Math.max(S.mini, Math.min(MAXI, K));
    var cs = E.camions.filter(function(c){ return c.tous.length; }).concat(E.camions.filter(function(c){ return !c.tous.length; })).slice(0, K).map(function(c){ return Object.assign({}, c); });
    var prises = {}; E.camions.forEach(function(c){ prises[c.k] = 1; });
    for(var n = 1; cs.length < K; n++){ var k = 'T' + ('0' + n).slice(-2); if(prises[k]) continue; prises[k] = 1; cs.push({ k: k, nom: 'Camion ' + n, coul: COUL[(n - 1) % COUL.length], tous: [], fixes: [], h: {}, neuf: true }); }
    cs.sort(function(a, b){ return a.k < b.k ? -1 : 1; });
    var R = calculer(E.pts, E.libres, cs);
    cs.forEach(function(c, i){ c.r = R[i] || []; });
    S.X = E.camions.filter(function(c){ return !cs.some(function(x){ return x.k === c.k; }); }).map(function(c){ return Object.assign({}, c); });   // camions vides laissés de côté
    S.K = K; S.C = cs; S.vue = null; S.seul = null; garde = S; compter(); dessiner(true);
  }
  function compter(){
    var pose = {}; S.E.libres.forEach(function(i){ pose[i] = 1; });
    S.pose = pose;
    S.C.forEach(function(c){
      c.neuves = heures(S.E.pts, c.r, c.h, pose);
      var s = 0, p = DEPART; c.r.forEach(function(i){ s += km(p, S.E.pts[i]); p = S.E.pts[i]; }); c.km = c.r.length ? Math.round(s + km(p, ARRIVEE)) : 0;
    });
  }
  function heure(c, i){ return c.neuves[i] || c.h[i] || ''; }
  function cacher(){   // les points et tracés du mode manuel sortent de la carte
    Object.keys(_mapMarkers).forEach(function(i){ try{ _mapMarkers[i].remove(); }catch(x){} });
    Object.keys(_mapPolylines).forEach(function(k){ _mapPolylines[k].forEach(function(l){ try{ l.remove(); }catch(x){} }); }); _mapPolylines = {};
  }
  function dessiner(cadre){
    if(!_mapInstance || !S) return;
    if(couche) couche.remove(); couche = L.layerGroup().addTo(_mapInstance);
    var bords = [DEPART, ARRIVEE];
    (S.C || []).forEach(function(c, x){
      var flou = S.seul !== null && S.seul !== undefined && S.seul !== x, op = flou ? 0.18 : 0.85;
      var l = c.r.map(function(i){ return S.E.pts[i]; }); if(!l.length) return;
      L.polyline([DEPART].concat(l, [ARRIVEE]), { color: c.coul, weight: 3.5, opacity: op, interactive: false }).addTo(couche);
      c.r.forEach(function(i, n){
        bords.push(S.E.pts[i]);
        var m = L.marker(S.E.pts[i], { icon: _cdPoint(c.coul, n + 1, 'n' + (S.vue === i ? ' f' : '')), opacity: flou ? 0.3 : 1, zIndexOffset: S.vue === i ? 900 : flou ? -200 : 0 }).addTo(couche);
        m.on('click', function(){ S.vue = S.vue === i ? null : i; dessiner(); });
      });
    });
    panneau();
    var v = S.vue && S.E.pts[S.vue];
    requestAnimationFrame(function(){ if(!_mapInstance) return; try{ _mapInstance.invalidateSize({ pan: false }); if(cadre && bords.length > 2) _mapInstance.fitBounds(bords, { padding: [28, 28] }); else if(v) _mapInstance.panInside(v, { padding: [45, 45] }); }catch(x){} });
  }
  function panneau(){
    var z = $('carte-auto'), h = '', E = S.E; if(!z) return;
    var retour = '<button type="button" class="cd-b" onclick="cdAutoFermer()">Repasser en manuel</button>';
    var perdus = E.perdus.length ? '<div style="background:#fff4e0;color:#7a4b00;border-radius:10px;padding:8px 10px;font-size:13px;margin-top:8px;">📍 Adresse introuvable, à placer à la main : <b>' + e(E.perdus.map(function(i){ return (getClients()[i] || {}).name || 'Client'; }).join(', ')) + '</b></div>' : '';
    if(!S.C){ z.innerHTML = '<div class="cd-vide">' + (Object.keys(getClients()).length ? (E.perdus.length ? 'Aucun client à proposer.' : 'Tous les clients ont déjà un camion.') : 'Aucun client dans cette collecte.') + '</div>' + perdus + '<div class="cd-r">' + retour + '</div>'; return; }
    if(S.vue){
      var id = S.vue, c = S.C.filter(function(x){ return x.r.indexOf(id) !== -1; })[0], n = c.r.indexOf(id) + 1, h1 = heure(c, id);
      h = _cdFicheHtml(id, '<div>🚛 ' + e(c.nom) + ' · arrêt ' + n + (h1 ? ' · vers ' + e(h1) : '') + '</div>', true);
      if(!S.pose[id]) h += '<div class="cd-vide">Déjà placé à la main : l’Auto n’y touche pas.</div>';
      else if(S.C.length > 1) h += '<div class="cd-r" style="flex-wrap:wrap;">' + S.C.map(function(x, i){ return x === c ? '' : '<button type="button" class="cd-b" style="flex:1 1 40%;color:#fff;background:' + e(x.coul) + ';" onclick="cdAutoBouger(' + i + ')">Mettre dans ' + e(x.nom) + '</button>'; }).join('') + '</div>';
      z.innerHTML = h + '<div class="cd-r"><button type="button" class="cd-b" onclick="cdAutoVue()">‹ Retour à la proposition</button></div>'; return;
    }
    var b = 'width:38px;height:34px;border:0;border-radius:9px;background:#eceff5;font:800 18px var(--font);color:#1a1a2e;cursor:pointer;';
    h = '<div class="cd-nb" style="margin-bottom:4px;"><b>Proposition pour ' + E.libres.length + ' client' + (E.libres.length > 1 ? 's' : '') + '</b><div style="display:flex;align-items:center;gap:8px;font-weight:700;">'
      + '<button type="button" aria-label="Un camion de moins" style="' + b + (S.K <= S.mini ? 'opacity:.35;' : '') + '" onclick="cdAutoNombre(-1)">−</button>' + S.K + ' camion' + (S.K > 1 ? 's' : '') + '<button type="button" aria-label="Un camion de plus" style="' + b + (S.K >= MAXI ? 'opacity:.35;' : '') + '" onclick="cdAutoNombre(1)">+</button></div></div>';
    S.C.forEach(function(c, i){
      var hs = c.r.map(function(x){ return heure(c, x); }).filter(Boolean);
      h += '<div onclick="cdAutoSeul(' + i + ')" style="display:flex;align-items:center;gap:9px;padding:5px 6px;border-radius:9px;cursor:pointer;font-size:14px;' + (S.seul === i ? 'background:#eef1f7;' : '') + '"><span style="width:16px;height:16px;border-radius:50%;flex:none;background:' + e(c.coul) + ';"></span><div style="flex:1;min-width:0;line-height:1.3;"><b>' + e(c.nom) + '</b><div style="color:#667;font-size:13px;">'
        + (c.r.length ? c.r.length + ' client' + (c.r.length > 1 ? 's' : '') + (hs.length ? ' · ' + hs[0] + ' → ' + hs[hs.length - 1] : '') + ' · ~' + c.km + ' km' : 'vide') + '</div></div><button type="button" class="qp-btn" onclick="event.stopPropagation();cdAutoQui(' + i + ')">👤 Qui part ?</button></div>';
    });
    if(S.C.some(function(c){ return c.r.some(function(i){ return S.pose[i] && !c.neuves[i]; }); })) h += '<div style="background:#fde8e8;color:#a11b1b;border-radius:10px;padding:8px 10px;font-size:13px;font-weight:700;margin-top:4px;">⚠️ Trop de clients pour finir avant 22h30 : ajoute un camion avec « + ».</div>';
    z.innerHTML = h + perdus + '<div class="cd-r">' + retour + '<button type="button" class="cd-b v" onclick="cdAutoUtiliser()">Utiliser cette proposition</button></div>';
  }
  window.cdAutoNombre = function(n){ if(S && S.C && S.K + n >= S.mini && S.K + n <= MAXI) lancer(S.K + n); };
  // Qui part dans ce camion (qui-part.js) : dans le brouillon seulement, écrit avec « Utiliser cette proposition ».
  window.cdAutoQui = function(i){
    if(!S || !S.C) return; var s = S, l = s.C.concat(s.X || []);
    l.forEach(function(c){ var hs = (c.r || []).map(function(x){ return heure(c, x); }).filter(Boolean); c.n = (c.r || []).length; c.hTxt = hs.length ? hs[0] + ' → ' + hs[hs.length - 1] : ''; });
    quiPartOuvrir(l, i, function(){ if(S === s) dessiner(); }, true);
  };
  window.cdAutoSeul = function(i){ if(!S || !S.C) return; S.seul = S.seul === i ? null : i; dessiner(); };
  window.cdAutoVue = function(){ if(!S) return; S.vue = null; dessiner(); };
  window.cdAutoBouger = function(x){
    var id = S && S.vue, t = id && S.C[x]; if(!t || !S.pose[id]) return;
    S.C.forEach(function(c){ c.r = c.r.filter(function(i){ return i !== id; }); });
    var b = null; for(var p = 0; p <= t.r.length; p++){ var a = p ? S.E.pts[t.r[p - 1]] : DEPART, z = p < t.r.length ? S.E.pts[t.r[p]] : ARRIVEE, c = km(a, S.E.pts[id]) + km(S.E.pts[id], z) - km(a, z); if(!b || c < b.c) b = { c: c, p: p }; }
    t.r.splice(b.p, 0, id); compter(); dessiner();
  };
  // Retour au manuel : le brouillon n'a rien écrit, on remet simplement les points.
  window.cdAutoFermer = function(){
    if(!S) return;
    clearTimeout(attente); S = null; if(couche){ couche.remove(); couche = null; }
    mode(false);
    _filtrerCarte(null); _rafraichirCarte(); _cdMajCamions(); _updateSelectionUI();
  };
  var envoi = false;
  window.cdAutoUtiliser = function(){
    if(!S || !S.C || envoi) return;
    if(!possible()){ showToastNew('⚠️ Cette collecte est terminée.'); return; }
    // Entre-temps, un collègue a pu placer un client ou changer un camion : on refait la proposition plutôt que d'écraser son travail.
    if(etat().sig !== S.E.sig){ var K = S.K; garde = null; S = { vue: null }; attendre(K); showToastNew('🔄 Quelqu’un a modifié les camions : voici une nouvelle proposition.'); return; }
    var qui = S.C.concat(S.X || []).filter(function(c){ return c.change && (!c.neuf || c.r.length); }), s = S;
    if(!qui.length){ appliquer([], []); return; }
    envoi = true;
    quiPartCodes(qui).then(function(){ envoi = false; if(S !== s) return; if(etat().sig !== s.E.sig){ window.cdAutoUtiliser(); return; }
      appliquer(qui, qui.filter(function(c){ return c.externe && c.change; })); }).catch(function(x){ envoi = false; console.error('auto : qui part', x); showToastNew('❌ Pas enregistré : ' + ((x && x.message) || 'connexion')); });
  };
  function appliquer(qui, externes){
    var C = S.C, ids = S.E.libres.slice(), pose = S.pose;
    getTrucks(); getAssigned();
    var D = dispatchParCollecte[currentCollecteId]; if(!D.trucks) D.trucks = {}; if(!D.assigned) D.assigned = {};
    _sauvegarderHistorique('auto', null, ids);
    C.forEach(function(c){
      var neufs = c.r.filter(function(i){ return pose[i]; }); if(!neufs.length) return;
      var t = D.trucks[c.k]; if(!t) t = D.trucks[c.k] = { name: c.nom, clients: [], validated: [], refused: [], hours: {}, cancelled: [], wazeTs: {}, finTs: {}, color: c.coul };
      if(!t.hours) t.hours = {};
      // les clients du camion sans adresse connue gardent leur place : juste après celui qui les précédait
      var ordre = c.r.slice(); c.tous.forEach(function(i, n){ if(ordre.indexOf(i) === -1) ordre.splice(n ? ordre.indexOf(c.tous[n - 1]) + 1 : 0, 0, i); });
      t.clients = ordre;
      neufs.forEach(function(i){ D.assigned[i] = c.k; t.hours[i] = c.neuves[i] || ''; });
    });
    truckCount = Object.keys(D.trucks).length;
    if(qui.length) quiPartPoser(qui, true).catch(function(x){ console.error('auto : qui part', x); showToastNew('❌ Pas enregistré : ' + ((x && x.message) || 'connexion')); }); else sauvegarder();
    addActivity('✨', currentUser.bg, '<strong style="color:' + currentUser.color + '">' + currentUser.name + '</strong> a utilisé la proposition automatique : <strong>' + ids.length + ' client' + (ids.length > 1 ? 's' : '') + '</strong> dans ' + C.filter(function(c){ return c.r.length; }).length + ' camion(s)' + _sufColl(), "À l'instant");
    garde = null; window.cdAutoFermer();
    showToastNew('✅ Camions remplis. Tu peux ajuster, ou « Annuler » pour revenir en arrière.');
    quiPartMontrerCodes(externes.map(function(c){ return { nom: c.nom, code: c.code }; }));
  }
})();
