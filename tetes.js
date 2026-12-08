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
  var affiches = {};          // id → élément
  var boite = null;

  function surAccueil(){
    var s = document.querySelector('.screen.active');
    return !!(s && s.id === 's-espaces' && window.currentUser && A());
  }
  function quiEnLigne(){
    var a = A(); if(!a) return [];
    var moi = a.moi();
    var l = a.equipe().filter(function(c){ return c.id !== moi && a.enLigne(c.id); }).map(function(c){ return c.id; });
    return moi ? [moi].concat(l) : l;
  }
  function creer(id){
    var a = A(), c = a.collab(id) || (window.currentUser && window.currentUser.id === id ? window.currentUser : {}) || {};
    var nom = id === a.moi() ? 'Toi' : a.nomDe(id);
    var el = document.createElement('button');
    el.type = 'button'; el.className = 'tt-b'; el.setAttribute('data-tt', id);
    el.setAttribute('aria-label', nom + ' est en ligne' + (id === a.moi() ? '' : ' — ouvrir la conversation'));
    el.innerHTML = '<span class="tt-in">'
      + '<span class="tt-nom"><i></i>' + a.esc(nom) + '</span>'
      + '<span class="tt-ep" style="background:' + a.esc(c.color || '#64748b') + '"></span>'
      + '<span class="tt-t" data-ph="' + a.esc(id) + '" style="background:' + a.esc(c.bg || '#e2e8f0') + ';color:' + a.esc(c.color || '#333') + '">' + a.esc(id) + '</span>'
      + '</span>';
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
    if(!voir){ boite.style.display = 'none'; return; }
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
      }
      el.style.order = i;
    });
    boite.classList.toggle('serre', ids.length > 4);
  }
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
    + '#tt{position:fixed;left:0;right:0;bottom:env(safe-area-inset-bottom);height:112px;z-index:59;overflow:hidden;pointer-events:none;display:flex;align-items:flex-end;gap:6px;padding:0 14px}'
    + 'html.lk-dock-on #tt{bottom:calc(max(12px,env(safe-area-inset-bottom)) + 52px)}'
    + 'html.ap-en-appel #tt{display:none !important}'
    + 'html.tt-on #s-espaces .content{padding-bottom:calc(var(--tt-pad,0px) + 150px) !important}'
    + '.tt-b{pointer-events:auto;flex:none;width:74px;height:104px;border:0;background:none;padding:0;margin:0;cursor:pointer;position:relative;transform:translateY(112px);transition:transform .55s cubic-bezier(.3,1.6,.5,1);-webkit-tap-highlight-color:transparent}'
    + '.tt-b.la{transform:translateY(0)}'
    + '.tt-b.part{transform:translateY(112px);transition:transform .45s ease-in}'
    + '.tt-in{position:absolute;inset:0;animation:ttRespire 2.6s ease-in-out infinite}'
    + '@keyframes ttRespire{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-4px) rotate(-2deg)}}'
    + '.tt-ep{position:absolute;left:9px;right:9px;bottom:0;height:40px;border-radius:30px 30px 8px 8px;border:3px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,.2)}'
    + '.tt-t{position:absolute;left:14px;top:20px;width:46px;height:54px;border-radius:50%;border:3px solid #fff !important;box-shadow:0 3px 8px rgba(0,0,0,.22);display:flex;align-items:center;justify-content:center;font:800 15px var(--font,system-ui);box-sizing:border-box}'
    + '.tt-nom{position:absolute;left:50%;top:0;transform:translateX(-50%);background:#fff;color:#14171c;font:800 10.5px var(--font,system-ui);padding:2px 6px;border-radius:10px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.15);max-width:72px;overflow:hidden;text-overflow:ellipsis;z-index:1}'
    + '.tt-nom i{display:inline-block;width:7px;height:7px;border-radius:50%;background:#22C55E;margin-right:4px;vertical-align:1px}'
    + '#tt.serre{gap:0;padding:0 6px}#tt.serre .tt-b{width:62px}#tt.serre .tt-t{left:8px}#tt.serre .tt-ep{left:4px;right:4px}#tt.serre .tt-b:nth-child(even) .tt-nom{top:-2px}'
    + '@media (prefers-reduced-motion:reduce){.tt-b,.tt-in{transition:none;animation:none}}';
  document.head.appendChild(st);
})();
