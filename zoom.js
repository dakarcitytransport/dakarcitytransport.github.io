/* ═══════════════════════════════════════════════════════════════════════
   ZOOM SUR LES PHOTOS (08/12/2026)
   Cobey : « quand on regarde les photos prises par les collaborateurs dans les fiches clients […] on pouvait pas
   zoomer […] des bidons qui avaient des inscriptions […] je voulais zoomer sur les inscriptions pour pouvoir lire ».
   L'appli bloque le zoom du téléphone (user-scalable=no) : cette visionneuse fait son propre zoom.
     - pincer à deux doigts : zoom (jusqu'à ×8), centré entre les doigts ;
     - toucher deux fois : zoom ×3 à cet endroit, ou retour à la taille normale ;
     - un doigt quand c'est zoomé : se déplacer dans la photo ;
     - ✕, ou toucher le fond noir quand ce n'est pas zoomé : fermer.
   window.dctZoomPhoto(src, [ligne1, ligne2…]) — utilisé par les fiches (departs.js), Photos (dct-app.html), la Discussion.
   ═══════════════════════════════════════════════════════════════════════ */
(function(){
  'use strict';
  function esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  var MAX = 8;

  window.dctZoomPhoto = function(src, lignes){
    if(!src) return;
    var ancien = document.getElementById('zp'); if(ancien) ancien.remove();
    var o = document.createElement('div'); o.id = 'zp'; o.className = 'zp';
    o.innerHTML = '<div class="zp-scene"><img alt="Photo" draggable="false"></div>'
      + '<button type="button" class="zp-x" aria-label="Fermer">✕</button>'
      + '<div class="zp-aide">Pince avec deux doigts ou touche deux fois pour zoomer</div>'
      + ((lignes || []).filter(Boolean).length ? '<div class="zp-leg">' + (lignes || []).filter(Boolean).map(function(l){ return '<span>' + esc(l) + '</span>'; }).join('') + '</div>' : '');
    var img = o.querySelector('img'), scene = o.querySelector('.zp-scene');
    img.src = src;
    document.body.appendChild(o);

    var s = 1, tx = 0, ty = 0;                        // zoom et décalage (px, depuis le centre)
    function borner(){
      var W = scene.clientWidth, H = scene.clientHeight;
      var iw = img.offsetWidth * s, ih = img.offsetHeight * s;
      var mx = Math.max(0, (iw - W) / 2), my = Math.max(0, (ih - H) / 2);
      tx = Math.min(mx, Math.max(-mx, tx)); ty = Math.min(my, Math.max(-my, ty));
    }
    function poser(anime){
      if(s <= 1.001){ s = 1; tx = 0; ty = 0; } else borner();
      img.style.transition = anime ? 'transform .22s ease' : 'none';
      img.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + s + ')';
      o.classList.toggle('zoome', s > 1);
    }
    // zoomer autour d'un point de l'écran (px, x/y)
    function zoomVers(ns, x, y){
      ns = Math.min(MAX, Math.max(1, ns));
      var r = scene.getBoundingClientRect(), cx = x - (r.left + r.width / 2), cy = y - (r.top + r.height / 2);
      tx = cx - (cx - tx) * ns / s; ty = cy - (cy - ty) * ns / s; s = ns;
    }

    var doigts = {}, debut = null, dernierTap = 0, bouge = false;
    function liste(){ return Object.keys(doigts).map(function(k){ return doigts[k]; }); }
    scene.addEventListener('pointerdown', function(e){
      try{ scene.setPointerCapture(e.pointerId); }catch(_){}
      doigts[e.pointerId] = { x: e.clientX, y: e.clientY };
      var L = liste(); bouge = false;
      if(L.length === 2){ debut = { d: dist(L[0], L[1]), s: s, mx: (L[0].x + L[1].x) / 2, my: (L[0].y + L[1].y) / 2, tx: tx, ty: ty }; }
      else if(L.length === 1){ debut = { x: e.clientX, y: e.clientY, tx: tx, ty: ty }; }
    });
    scene.addEventListener('pointermove', function(e){
      if(!doigts[e.pointerId]) return;
      doigts[e.pointerId] = { x: e.clientX, y: e.clientY };
      var L = liste();
      if(L.length >= 2 && debut && debut.d){
        bouge = true;
        var mx = (L[0].x + L[1].x) / 2, my = (L[0].y + L[1].y) / 2;
        s = debut.s; tx = debut.tx; ty = debut.ty;
        zoomVers(debut.s * dist(L[0], L[1]) / debut.d, debut.mx, debut.my);
        tx += mx - debut.mx; ty += my - debut.my;     // on peut aussi déplacer en pinçant
        poser(false);
      } else if(L.length === 1 && debut && debut.x != null){
        var dx = e.clientX - debut.x, dy = e.clientY - debut.y;
        if(Math.abs(dx) + Math.abs(dy) > 6) bouge = true;
        if(s > 1){ tx = debut.tx + dx; ty = debut.ty + dy; poser(false); }
      }
    });
    function fin(e){
      var etait = liste().length;
      delete doigts[e.pointerId];
      var L = liste();
      if(L.length === 1){ debut = { x: L[0].x, y: L[0].y, tx: tx, ty: ty }; return; }   // on lève un doigt sur deux : on continue à déplacer
      debut = null;
      if(etait === 1 && !bouge && e.type === 'pointerup'){
        var n = Date.now();
        if(n - dernierTap < 320){   // double toucher
          dernierTap = 0;
          if(s > 1){ s = 1; tx = 0; ty = 0; } else zoomVers(3, e.clientX, e.clientY);
          poser(true);
        } else {
          dernierTap = n;
          // un seul toucher sur le fond noir (hors photo), pas zoomé : on ferme
          var r = img.getBoundingClientRect();
          if(s === 1 && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)){
            setTimeout(function(){ if(dernierTap === n) fermer(); }, 330);
          }
        }
      }
    }
    scene.addEventListener('pointerup', fin);
    scene.addEventListener('pointercancel', fin);
    // ordinateur : molette
    scene.addEventListener('wheel', function(e){ e.preventDefault(); zoomVers(s * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX, e.clientY); poser(false); }, { passive: false });
    function fermer(){ o.remove(); document.removeEventListener('keydown', clavier); }
    function clavier(e){ if(e.key === 'Escape') fermer(); }
    document.addEventListener('keydown', clavier);
    o.querySelector('.zp-x').addEventListener('click', function(e){ e.stopPropagation(); fermer(); });
    function dist(a, b){ return Math.hypot(a.x - b.x, a.y - b.y) || 1; }
    window._zpEtat = function(){ return { s: s, tx: tx, ty: ty }; };
  };

  var st = document.createElement('style');
  st.textContent = ''
    + '.zp{position:fixed;inset:0;z-index:100010;background:#000;display:flex;flex-direction:column;color:#fff;font-family:var(--font,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif)}'
    + '.zp-scene{flex:1;position:relative;overflow:hidden;touch-action:none;display:flex;align-items:center;justify-content:center}'
    + '.zp-scene img{max-width:100%;max-height:100%;object-fit:contain;transform-origin:50% 50%;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;will-change:transform}'
    + '.zp-x{position:absolute;top:max(12px,env(safe-area-inset-top));right:14px;width:42px;height:42px;border-radius:50%;border:0;background:rgba(255,255,255,.18);color:#fff;font-size:20px;cursor:pointer;z-index:2}'
    + '.zp-aide{position:absolute;left:50%;transform:translateX(-50%);top:max(20px,calc(env(safe-area-inset-top) + 8px));font-size:12.5px;font-weight:700;background:rgba(255,255,255,.14);padding:6px 11px;border-radius:12px;pointer-events:none;white-space:nowrap;animation:zpAide 3.5s forwards}'
    + '@keyframes zpAide{0%,70%{opacity:1}100%{opacity:0}}.zp.zoome .zp-aide{display:none}'
    + '.zp-leg{display:flex;flex-direction:column;align-items:center;gap:3px;padding:10px 16px max(14px,env(safe-area-inset-bottom));font-size:13px;font-weight:700;text-align:center}'
    + '.zp.zoome .zp-leg{opacity:.35}';
  document.head.appendChild(st);
})();
