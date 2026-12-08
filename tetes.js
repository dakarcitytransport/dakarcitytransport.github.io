/* ═══════════════════════════════════════════════════════════════════════
   LES TÊTES EN LIGNE, SUR L'ACCUEIL (08/12/2026)
   Cobey : « sur l'écran d'accueil […] voir apparaître les têtes des photos de profil des personnes qui sont
   connectées […] comme les bitmojis qu'on voit sur Snapchat […] si on voit un bitmoji d'une personne dans
   l'accueil, ça veut dire qu'il est connecté » ; « il y aura une animation de levée et descente […] ou ça va juste
   être des ronds ? » ; « moi tu peux me mettre aussi ».
   - Une tête par personne en ligne (présence de la Discussion : dct_presence, moins de 2 min 30), moi en premier.
   - Elle MONTE de derrière la barre du bas quand la personne arrive, bouge doucement, REDESCEND quand elle part.
   - Tête = photo de profil (photos.js, attribut data-ph) en ovale ; sinon les initiales. Épaules à sa couleur.
   - Toucher une tête : la conversation avec cette personne (la mienne : la Discussion).
   Seulement sur l'accueil (s-espaces). Rien n'est écrit dans la base.
   ═══════════════════════════════════════════════════════════════════════ */
(function(){
  'use strict';
  function A(){ return window._dcApi || null; }
  function $(id){ return document.getElementById(id); }
  /* Avatars dessinés (style Bitmoji), faits le 08/12/2026 à partir des photos de profil : avatars/<ID>.png
     (fond transparent, tête + épaules). Sans avatar : la photo ronde, ou les initiales. */
  var AVATARS = { AD:1, AB:1, AM:1, BO:1, IB:1, IS:1, MN:1, SA:1 };
  var AV_V = 1;
  function teteHtml(id){
    var a = A(), c = a.collab(id) || (window.currentUser && window.currentUser.id === id ? window.currentUser : {}) || {};
    if(AVATARS[id]) return '<img class="tt-av" alt="" draggable="false" src="avatars/' + id + '.png?v=' + AV_V + '">';
    return '<span class="tt-t" data-ph="' + a.esc(id) + '" style="background:' + a.esc(c.bg || '#e2e8f0') + ';color:' + a.esc(c.color || '#333') + '">' + a.esc(id) + '</span>';
  }
  /* Petit son quand quelqu'un arrive (08/12/2026, Cobey : « un petit effet sonore quand quelqu'un se connecte »).
     Deux notes douces fabriquées par le téléphone (pas de fichier). L'iPhone n'autorise le son qu'après un premier
     toucher : on prépare le son au premier toucher. En mode silencieux, l'iPhone ne le joue pas. */
  var ctxSon = null, dernierSon = 0;
  function preparerSon(){
    try{
      if(!ctxSon){ var AC = window.AudioContext || window.webkitAudioContext; if(!AC) return; ctxSon = new AC(); }
      if(ctxSon.state === 'suspended') ctxSon.resume();
    }catch(e){}
  }
  ['touchstart', 'pointerdown', 'keydown'].forEach(function(t){ document.addEventListener(t, preparerSon, { passive: true, capture: true }); });
  function sonArrivee(){
    var n = Date.now(); if(n - dernierSon < 1500) return; dernierSon = n;
    if(document.hidden || document.documentElement.classList.contains('ap-en-appel')) return;
    try{
      if(!ctxSon || ctxSon.state !== 'running') return;
      var t0 = ctxSon.currentTime + .02;
      [[880, 0], [1318.5, .11]].forEach(function(nt){
        var o = ctxSon.createOscillator(), g = ctxSon.createGain();
        o.type = 'sine'; o.frequency.value = nt[0];
        g.gain.setValueAtTime(0.0001, t0 + nt[1]);
        g.gain.exponentialRampToValueAtTime(0.16, t0 + nt[1] + .015);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + nt[1] + .32);
        o.connect(g); g.connect(ctxSon.destination);
        o.start(t0 + nt[1]); o.stop(t0 + nt[1] + .35);
      });
    }catch(e){}
  }
  window._ttSon = sonArrivee;
  var affiches = {};          // id → élément
  var boite = null, dejaVu = 0;   // dejaVu : depuis quand l'accueil est affiché ; la bulle « Prénom » seulement pour une vraie arrivée

  function surAccueil(){
    var s = document.querySelector('.screen.active');
    return !!(s && s.id === 's-espaces' && window.currentUser && A());
  }
  function quiEnLigne(){
    var a = A(); if(!a) return [];
    var moi = a.moi();
    var l = a.equipe().filter(function(c){ return c.id !== moi && a.enLigne(c.id); }).map(function(c){ return c.id; });
    return l;   // 08/12/2026 — Cobey : « enlève-moi » ; chacun voit seulement les AUTRES (pas sa propre tête)
  }
  function creer(id){
    var a = A(), c = a.collab(id) || (window.currentUser && window.currentUser.id === id ? window.currentUser : {}) || {};
    var nom = id === a.moi() ? 'Toi' : a.nomDe(id);
    var el = document.createElement('button');
    el.type = 'button'; el.className = 'tt-b'; el.setAttribute('data-tt', id);
    el.setAttribute('aria-label', nom + ' est en ligne' + (id === a.moi() ? '' : ' — ouvrir la conversation'));
    el.innerHTML = '<span class="tt-in' + (AVATARS[id] ? ' av' : '') + '">' + teteHtml(id) + '<i class="tt-pt"></i></span>'
      + '<span class="tt-bul">' + a.esc(id === a.moi() ? 'Toi' : a.nomDe(id)) + '</span>';
    el.style.animationDelay = '';
    el.querySelector('.tt-in').style.animationDelay = (-Math.random() * 2.6).toFixed(2) + 's';
    el.addEventListener('click', function(){
      var api = A(); if(!api) return;
      if(id === api.moi()) api.ouvrir();
      else api.ouvrir(api.convPrivee(api.moi(), id));
    });
    return el;
  }
  function maj(){
    var voir = surAccueil();
    document.documentElement.classList.toggle('tt-on', voir);
    if(!boite){
      boite = document.createElement('div'); boite.id = 'tt'; boite.setAttribute('aria-label', 'Qui est en ligne');
      document.body.appendChild(boite);
    }
    if(!voir){ boite.style.display = 'none'; Object.keys(affiches).forEach(function(id){ affiches[id].remove(); }); affiches = {}; dejaVu = 0; return; }
    boite.style.display = '';
    var ids = quiEnLigne();
    // partis : la tête redescend, puis disparaît
    Object.keys(affiches).forEach(function(id){
      if(ids.indexOf(id) >= 0) return;
      var el = affiches[id]; delete affiches[id];
      el.classList.remove('la'); el.classList.add('part');
      setTimeout(function(){ if(el.parentNode) el.remove(); }, 500);
    });
    // arrivés : la tête monte
    ids.forEach(function(id, i){
      var el = affiches[id];
      if(!el){
        el = affiches[id] = creer(id);
        boite.appendChild(el);
        void el.offsetWidth;
        setTimeout(function(){ el.classList.add('la'); }, 30 + i * 90);
        if(dejaVu && Date.now() - dejaVu > 3000 && id !== A().moi()){ el.classList.add('dit'); sonArrivee(); setTimeout(function(){ el.classList.remove('dit'); }, 3500); }
      }
      el.style.order = i;
    });
    boite.classList.toggle('serre', ids.length > 6);
    if(!dejaVu) dejaVu = Date.now();
  }
  /* Sur tous les autres écrans (Cobey : « l'écran d'accueil, on n'y est pas souvent ») : quand quelqu'un arrive,
     sa tête monte du bas de l'écran avec « Prénom est là », reste 4 s, puis redescend. Toucher : sa conversation. */
  var precedents = null, tDebut = Date.now(), file = [];
  function arrivees(){
    var a = A(); if(!a || !window.currentUser) return;
    var ids = quiEnLigne().filter(function(id){ return id !== a.moi(); });
    if(precedents === null || Date.now() - tDebut < 4000){ precedents = ids; return; }   // au démarrage : pas d'annonce
    var nouveaux = ids.filter(function(id){ return precedents.indexOf(id) < 0; });
    precedents = ids;
    if(surAccueil()) return;          // sur l'accueil, la rangée s'en charge
    nouveaux.forEach(annoncer);
  }
  function annoncer(id){
    var h = document.documentElement;
    if(h.classList.contains('ap-en-appel') || $('zp')) return;
    var a = A(), nom = a.nomDe(id);
    var el = document.createElement('button');
    el.type = 'button'; el.className = 'tt-pop'; el.setAttribute('aria-label', nom + ' est là — ouvrir la conversation');
    el.innerHTML = '<span class="tt-in' + (AVATARS[id] ? ' av' : '') + '">' + teteHtml(id) + '<i class="tt-pt"></i></span><span class="tt-pop-t"><b>' + a.esc(nom) + '</b> est là</span>';
    el.style.left = '14px'; el.style.bottom = 'calc(max(14px, env(safe-area-inset-bottom)) + ' + (64 + file.length * 70) + 'px)';
    file.push(el);
    document.body.appendChild(el);
    void el.offsetWidth; el.classList.add('la'); sonArrivee();
    function partir(){ if(!el.parentNode) return; el.classList.remove('la'); el.classList.add('part'); setTimeout(function(){ el.remove(); file = file.filter(function(x){ return x !== el; }); }, 450); }
    var t = setTimeout(partir, 4200);
    el.addEventListener('click', function(){ clearTimeout(t); partir(); var api = A(); if(api) api.ouvrir(api.convPrivee(api.moi(), id)); });
  }
  var majAccueil = maj;
  maj = function(){ try{ arrivees(); }catch(e){} majAccueil(); };
  window._ttMaj = maj;

  if(typeof window.goTo === 'function'){
    var origGoTo = window.goTo;
    window.goTo = function(){ var r = origGoTo.apply(this, arguments); try{ maj(); }catch(e){} return r; };
  }
  setInterval(function(){ try{ maj(); }catch(e){} }, 2000);
  document.addEventListener('visibilitychange', function(){ if(!document.hidden) try{ maj(); }catch(e){} });

  var st = document.createElement('style');
  st.textContent = ''
    // la bande : son bord bas est caché derrière la barre du bas (V2) ou le bas de l'écran (V1)
    // Les têtes sont rangées derrière le bord haut de la barre du bas (V2) ou le bas de l'écran (V1) et en dépassent.
    + '#tt{position:fixed;left:0;right:0;bottom:env(safe-area-inset-bottom);height:86px;z-index:59;overflow:hidden;pointer-events:none;display:flex;align-items:flex-end;padding:0 0 0 22px}'
    + 'html.lk-dock-on #tt{bottom:calc(max(12px,env(safe-area-inset-bottom)) + 72px)}'
    + 'html.ap-en-appel #tt{display:none !important}'
    + 'html.tt-on #s-espaces .content{padding-bottom:calc(var(--tt-pad,0px) + 120px) !important}'
    + '.tt-b{pointer-events:auto;flex:none;width:50px;height:62px;margin-right:6px;border:0;background:none;padding:0;cursor:pointer;position:relative;transform:translateY(70px);transition:transform .6s cubic-bezier(.34,1.56,.64,1);-webkit-tap-highlight-color:transparent}'
    + '.tt-b.la{transform:translateY(-4px)}'
    + '.tt-b.part{transform:translateY(70px);transition:transform .4s ease-in}'
    + '.tt-b:active .tt-in{transform:scale(.92)}'
    + '.tt-in{position:absolute;left:0;bottom:0;width:50px;height:50px;animation:ttFlotte 3.2s ease-in-out infinite;transform-origin:50% 100%}'
    + '@keyframes ttFlotte{0%,100%{transform:translateY(0) rotate(-3deg)}50%{transform:translateY(-3px) rotate(3deg)}}'
    + '.tt-t{position:absolute;inset:0;border-radius:50%;border:2.5px solid #fff !important;box-shadow:0 4px 14px rgba(15,23,42,.28);display:flex;align-items:center;justify-content:center;font:800 15px var(--font,system-ui);box-sizing:border-box;overflow:hidden}'
    + '.tt-pt{position:absolute;right:0;top:2px;width:12px;height:12px;border-radius:50%;background:#22C55E;border:2.5px solid #fff;box-sizing:border-box}'
    + '.tt-bul{position:absolute;left:50%;bottom:58px;transform:translate(-50%,6px) scale(.85);opacity:0;background:#111827;color:#fff;font:700 11.5px var(--font,system-ui);padding:4px 9px;border-radius:11px;white-space:nowrap;pointer-events:none;transition:opacity .25s,transform .25s}'
    + '.tt-bul:after{content:"";position:absolute;left:50%;bottom:-4px;margin-left:-4px;border:4px solid transparent;border-bottom:0;border-top-color:#111827}'
    + '.tt-b.dit .tt-bul{opacity:1;transform:translate(-50%,0) scale(1)}'
    + '#tt{padding-top:30px;height:116px}'
    + '#tt.serre .tt-b{margin-right:-6px}'
    // avatar dessiné : pas de rond, la silhouette avec son contour blanc
    + '.tt-in.av{width:62px;height:62px;left:-6px}.tt-av{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 4px 8px rgba(15,23,42,.3));-webkit-user-drag:none;user-select:none}'
    + '.tt-in.av .tt-pt{right:4px;top:6px}'
    // l'annonce sur les autres écrans
    + '.tt-pop{position:fixed;bottom:calc(max(14px,env(safe-area-inset-bottom)) + 70px);z-index:100005;border:0;background:none;padding:0;width:62px;height:62px;cursor:pointer;transform:translateY(160px);transition:transform .6s cubic-bezier(.34,1.56,.64,1);-webkit-tap-highlight-color:transparent}'
    + '.tt-pop.la{transform:translateY(0)}.tt-pop.part{transform:translateY(160px);transition:transform .4s ease-in}'
    + '.tt-pop .tt-in{width:62px;height:62px;left:0}.tt-pop .tt-in:not(.av) .tt-t{inset:4px}'
    + '.tt-pop-t{position:absolute;left:58px;bottom:14px;background:#111827;color:#fff;font:600 13px var(--font,system-ui);padding:6px 11px;border-radius:14px;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.25)}.tt-pop-t b{font-weight:800}'
    + '@media (prefers-reduced-motion:reduce){.tt-b,.tt-in{transition:none;animation:none}}';
  document.head.appendChild(st);
})();
