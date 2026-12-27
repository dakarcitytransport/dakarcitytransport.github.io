/* ═══════════════════════════════════════════════════════════
   DCT — « À qui est ce colis ? » (reconnaissance de colis par photo)
   27/12/2026

   Cobey : « On peut mettre une fonction de reconnaissance de colis pour,
   au cas où si on a un colis, on ne sait plus à qui c'est, on retrouve le
   client » — puis « fais la version gratuite ».

   Gratuit : la comparaison se fait SUR LE TÉLÉPHONE, avec un petit modèle
   de reconnaissance d'images (MobileNet, TensorFlow.js), hébergé dans
   libs/ — aucun service extérieur, aucune clé.

   Principe : on prend le colis en photo ; chaque photo de ramassage des
   clients du container (dct_photos_colis/<id>, france_photos/<id>) est
   réduite à une « empreinte » (une liste de nombres qui résume formes et
   couleurs) ; on classe les clients par ressemblance et on montre les
   10 premiers avec leur photo, pour qu'on reconnaisse le bon à l'œil.

   Limites connues (dites à Cobey) : très bien pour un colis qui a un look
   à lui (sac à carreaux : trouvé 1er sur les vraies photos) ; moyen pour
   les fûts noirs, qui se ressemblent tous et ne se distinguent que par les
   écritures au feutre, que ce modèle ne lit pas.

   Les empreintes sont gardées sur le téléphone (IndexedDB) : seules les
   photos jamais vues sont téléchargées et analysées la fois suivante.
   ═══════════════════════════════════════════════════════════ */
(function(){
  'use strict';

  var LIB_TF = 'libs/tf.min.js';
  var LIB_MODELE = 'libs/mobilenet/model.json';
  var COUCHE = 'global_average_pooling2d_1';
  var NB_RESULTATS = 10;
  var CADRAGES = [1, 0.6];   // image entière (carré central) + zoom au centre

  var _modele = null, _chargement = null;
  var _etat = { departId: null, annule: false };

  function e(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); }

  /* ---------- chargement du modèle (une seule fois) ---------- */
  function chargerScript(src){
    return new Promise(function(ok, ko){
      var s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = function(){ ko(new Error('script ' + src)); };
      document.head.appendChild(s);
    });
  }
  function chargerModele(){
    if(_modele) return Promise.resolve(_modele);
    if(_chargement) return _chargement;
    _chargement = (window.tf ? Promise.resolve() : chargerScript(LIB_TF))
      .then(function(){ return window.tf.ready(); })
      .then(function(){ return window.tf.loadLayersModel(LIB_MODELE); })
      .then(function(base){
        _modele = window.tf.model({ inputs: base.inputs, outputs: base.getLayer(COUCHE).output });
        return _modele;
      })
      .catch(function(err){ _chargement = null; throw err; });
    return _chargement;
  }

  /* ---------- empreinte d'une image ---------- */
  function imageDepuis(src){
    return new Promise(function(ok, ko){
      var im = new Image();
      im.onload = function(){ ok(im); };
      im.onerror = function(){ ko(new Error('image illisible')); };
      im.src = src;
    });
  }
  // Une photo de téléphone fait 4000 px : on la réduit avant tout calcul.
  function reduire(im, max){
    var r = Math.min(1, max / Math.max(im.width, im.height));
    var cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(im.width * r)); cv.height = Math.max(1, Math.round(im.height * r));
    cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
    return cv;
  }
  function vignette(cv){
    var n = 160, cote = Math.min(cv.width, cv.height);
    var v = document.createElement('canvas'); v.width = n; v.height = n;
    v.getContext('2d').drawImage(cv, (cv.width - cote) / 2, (cv.height - cote) / 2, cote, cote, 0, 0, n, n);
    return v.toDataURL('image/jpeg', 0.7);
  }
  function empreintes(cv){
    var tf = window.tf, out = [];
    CADRAGES.forEach(function(f){
      var t = tf.tidy(function(){
        var x = tf.browser.fromPixels(cv).toFloat();
        var h = x.shape[0], w = x.shape[1], s = Math.max(1, Math.floor(Math.min(h, w) * f));
        x = x.slice([Math.floor((h - s) / 2), Math.floor((w - s) / 2), 0], [s, s, 3]);
        x = tf.image.resizeBilinear(x, [224, 224]).div(127.5).sub(1).expandDims(0);
        var v = _modele.predict(x).flatten();
        return v.div(v.norm().add(1e-8));
      });
      out.push(Array.prototype.slice.call(t.dataSync()));
      t.dispose();
    });
    return out;
  }
  function ressemblance(a, b){
    var best = -1;
    a.forEach(function(x){ b.forEach(function(y){
      var s = 0; for(var i = 0; i < x.length; i++) s += x[i] * y[i];
      if(s > best) best = s;
    }); });
    return best;
  }

  /* ---------- mémoire du téléphone (IndexedDB) ---------- */
  var _db = null;
  function base(){
    if(_db) return Promise.resolve(_db);
    return new Promise(function(ok){
      try{
        var rq = indexedDB.open('dct_reco', 1);
        rq.onupgradeneeded = function(){ rq.result.createObjectStore('emp'); };
        rq.onsuccess = function(){ _db = rq.result; ok(_db); };
        rq.onerror = function(){ ok(null); };
      }catch(err){ ok(null); }
    });
  }
  function lireCache(cle){
    return base().then(function(db){
      if(!db) return null;
      return new Promise(function(ok){
        try{
          var rq = db.transaction('emp', 'readonly').objectStore('emp').get(cle);
          rq.onsuccess = function(){ ok(rq.result || null); };
          rq.onerror = function(){ ok(null); };
        }catch(err){ ok(null); }
      });
    });
  }
  function ecrireCache(cle, val){
    return base().then(function(db){
      if(!db) return;
      try{ db.transaction('emp', 'readwrite').objectStore('emp').put(val, cle); }catch(err){}
    });
  }

  /* ---------- lecture des photos ---------- */
  function urlBase(){
    try{ return firebase.app().options.databaseURL.replace(/\/$/, ''); }catch(err){ return ''; }
  }
  function jeton(){
    try{
      var u = firebase.auth && firebase.auth().currentUser;
      return u ? u.getIdToken() : Promise.resolve(null);
    }catch(err){ return Promise.resolve(null); }
  }
  // Clés seules (?shallow=true) : on ne télécharge pas les photos déjà analysées.
  function clesRest(tok, chemin){
    return fetch(urlBase() + '/' + chemin + '.json?shallow=true&auth=' + encodeURIComponent(tok))
      .then(function(r){ if(!r.ok) throw new Error('rest ' + r.status); return r.json(); })
      .then(function(j){ return j ? Object.keys(j) : []; });
  }
  function photoRest(tok, chemin){
    return fetch(urlBase() + '/' + chemin + '.json?auth=' + encodeURIComponent(tok))
      .then(function(r){ if(!r.ok) throw new Error('rest ' + r.status); return r.json(); });
  }
  function srcPhoto(p){
    if(typeof p === 'string') return p.indexOf('data:image') === 0 ? p : null;
    return (p && typeof p.d === 'string' && p.d.indexOf('data:image') === 0) ? p.d : null;
  }

  // Liste des fiches du container affiché (même liste que l'écran, voir depDetail).
  function fichesDuContainer(id){
    var l = (window._depDetailAffichesId === id && window._depDetailAffiches) || [];
    return l.map(function(x){
      return { x: x, chemin: (x.france ? 'france_photos/' : 'dct_photos_colis/') + x.clientId };
    });
  }

  // Toutes les empreintes des photos du container : [{fiche, cle, emp, vig}]
  function analyserContainer(id, progres){
    var fiches = fichesDuContainer(id);
    var res = [];
    return jeton().then(function(tok){
      // 1) quelles photos existent ?
      var etape1 = fiches.map(function(f){
        if(tok){
          return clesRest(tok, f.chemin).then(function(cles){ f.cles = cles; })
            .catch(function(){ f.cles = null; });
        }
        f.cles = null; return Promise.resolve();
      });
      return Promise.all(etape1).then(function(){
        // Sans accès direct (pas de jeton), on se rabat sur la base de l'appli :
        // une lecture complète, pour les seules fiches marquées « avec photo ».
        var aLire = [];
        fiches.forEach(function(f){
          if(f.cles) f.cles.forEach(function(k){ aLire.push({ f: f, k: k }); });
          else if(f.x.c && f.x.c.aPhotoColis) aLire.push({ f: f, k: null });
        });
        var total = aLire.length, fait = 0;
        progres(0, total);
        // 2) une à une (le téléphone ne supporte pas d'en analyser 100 en même temps)
        var chaine = Promise.resolve();
        aLire.forEach(function(it){
          chaine = chaine.then(function(){
            if(_etat.annule) return;
            return traiter(tok, it).then(function(lst){
              lst.forEach(function(r){ res.push(r); });
              fait++; progres(fait, total);
            }).catch(function(err){ console.error('reco: photo', err); fait++; progres(fait, total); });
          });
        });
        return chaine.then(function(){ return res; });
      });
    });
  }
  function traiter(tok, it){
    var f = it.f;
    if(it.k){
      var cle = f.chemin + '/' + it.k;
      return lireCache(cle).then(function(c){
        if(c && c.emp) return [{ fiche: f, cle: cle, emp: c.emp, vig: c.vig }];
        return photoRest(tok, cle).then(function(p){
          var src = srcPhoto(p);
          if(!src) return [];
          return analyserSrc(src).then(function(a){
            ecrireCache(cle, a);
            return [{ fiche: f, cle: cle, emp: a.emp, vig: a.vig }];
          });
        });
      });
    }
    // Repli : toutes les photos de la fiche d'un coup, par la base de l'appli.
    return new Promise(function(ok){
      try{
        firebase.database().ref(f.chemin).once('value', function(sn){ ok(sn.val() || {}); }, function(){ ok({}); });
      }catch(err){ ok({}); }
    }).then(function(v){
      var cles = Object.keys(v || {});
      var out = [], ch = Promise.resolve();
      cles.forEach(function(k){
        ch = ch.then(function(){
          var cle = f.chemin + '/' + k;
          return lireCache(cle).then(function(c){
            if(c && c.emp){ out.push({ fiche: f, cle: cle, emp: c.emp, vig: c.vig }); return; }
            var src = srcPhoto(v[k]);
            if(!src) return;
            return analyserSrc(src).then(function(a){
              ecrireCache(cle, a);
              out.push({ fiche: f, cle: cle, emp: a.emp, vig: a.vig });
            });
          });
        });
      });
      return ch.then(function(){ return out; });
    });
  }
  function analyserSrc(src){
    return imageDepuis(src).then(function(im){
      var cv = reduire(im, 480);
      return { emp: empreintes(cv), vig: vignette(cv) };
    });
  }

  /* ---------- écran ---------- */
  function css(){
    if(document.getElementById('reco-css')) return;
    var st = document.createElement('style'); st.id = 'reco-css';
    st.textContent =
      '#reco-ov{position:fixed;inset:0;z-index:9000;background:#f4f5fb;display:flex;flex-direction:column;font-family:inherit;}'
      + '#reco-ov .reco-hd{display:flex;align-items:center;gap:10px;padding:calc(12px + env(safe-area-inset-top)) 14px 12px;background:#252599;color:#fff;}'
      + '#reco-ov .reco-hd b{flex:1;font-size:16px;}'
      + '#reco-ov .reco-x{background:rgba(255,255,255,.18);border:none;color:#fff;font-size:15px;font-weight:700;border-radius:10px;padding:8px 12px;font-family:inherit;}'
      + '#reco-ov .reco-ct{flex:1;overflow:auto;padding:16px 14px calc(24px + env(safe-area-inset-bottom));}'
      + '#reco-ov .reco-btn{display:block;width:100%;padding:15px;border-radius:14px;border:none;background:#252599;color:#fff;font-size:16px;font-weight:800;font-family:inherit;cursor:pointer;}'
      + '#reco-ov .reco-btn2{background:#fff;color:#252599;border:2px solid #252599;margin-top:10px;font-size:14px;padding:11px;}'
      + '#reco-ov .reco-aide{font-size:13px;color:#555;line-height:1.5;margin:12px 2px 0;}'
      + '#reco-ov .reco-q{display:flex;gap:12px;align-items:center;margin-bottom:14px;}'
      + '#reco-ov .reco-q img{width:76px;height:76px;object-fit:cover;border-radius:12px;border:2px solid #252599;}'
      + '#reco-ov .reco-barre{height:8px;background:#dfe1f0;border-radius:6px;overflow:hidden;margin-top:8px;}'
      + '#reco-ov .reco-barre i{display:block;height:100%;width:0;background:#252599;transition:width .2s;}'
      + '#reco-ov .reco-it{display:flex;gap:12px;align-items:center;background:#fff;border:1.5px solid #e3e5f0;border-radius:14px;padding:9px;margin-bottom:9px;cursor:pointer;}'
      + '#reco-ov .reco-it img{width:84px;height:84px;object-fit:cover;border-radius:10px;flex:none;background:#eee;}'
      + '#reco-ov .reco-n{font-weight:800;font-size:15px;color:#1b1b3a;}'
      + '#reco-ov .reco-d{font-size:12.5px;color:#666;margin-top:3px;line-height:1.35;}'
      + '#reco-ov .reco-rg{flex:none;width:28px;height:28px;border-radius:50%;background:#252599;color:#fff;font-weight:800;font-size:13px;display:flex;align-items:center;justify-content:center;}';
    document.head.appendChild(st);
  }
  function ov(){ return document.getElementById('reco-ov'); }
  function contenu(h){ var c = document.querySelector('#reco-ov .reco-ct'); if(c) c.innerHTML = h; }

  window.recoFermer = function(){
    _etat.annule = true;
    var o = ov(); if(o) o.remove();
  };

  window.recoOuvrir = function(departId){
    css();
    _etat = { departId: departId || window._depDetailAffichesId, annule: false };
    var o = ov(); if(o) o.remove();
    o = document.createElement('div'); o.id = 'reco-ov';
    o.innerHTML = '<div class="reco-hd"><b>&#128247; À qui est ce colis ?</b>'
      + '<button type="button" class="reco-x" onclick="recoFermer()">Fermer</button></div>'
      + '<div class="reco-ct"></div>'
      + '<input type="file" id="reco-fichier" accept="image/*" style="display:none" onchange="recoPhotoChoisie(this)">';
    document.body.appendChild(o);
    var nb = fichesDuContainer(_etat.departId).length;
    contenu('<button type="button" class="reco-btn" onclick="document.getElementById(\'reco-fichier\').click()">&#128247; Prendre le colis en photo</button>'
      + '<p class="reco-aide">L\'appli compare ta photo aux photos de ramassage des <b>' + nb + ' client' + (nb > 1 ? 's' : '')
      + '</b> de ce container, et te montre ceux qui ressemblent le plus.<br><br>'
      + 'Conseil : prends le colis <b>seul et en entier</b>, d\'assez près.<br>'
      + 'Marche très bien pour un sac, une valise, un carton marqué. Pour un fût noir, vérifie les écritures au feutre.</p>');
    chargerModele().catch(function(err){ console.error('reco: modèle', err); });
  };

  window.recoPhotoChoisie = function(inp){
    var fi = inp && inp.files && inp.files[0];
    if(!fi) return;
    inp.value = '';
    var url = URL.createObjectURL(fi);
    _etat.annule = false;
    var tete = '<div class="reco-q"><img src="' + url + '" alt=""><div style="flex:1;">'
      + '<div class="reco-n" id="reco-msg">Préparation…</div>'
      + '<div class="reco-barre"><i id="reco-bar"></i></div></div></div>';
    contenu(tete);
    var msg = function(t){ var m = document.getElementById('reco-msg'); if(m) m.textContent = t; };
    var bar = function(p){ var b = document.getElementById('reco-bar'); if(b) b.style.width = Math.round(p * 100) + '%'; };
    var empQ;
    chargerModele()
      .then(function(){ return imageDepuis(url); })
      .then(function(im){ empQ = empreintes(reduire(im, 640)); })
      .then(function(){
        msg('Je regarde les photos du container…');
        return analyserContainer(_etat.departId, function(f, t){
          if(t) msg('Je compare… ' + f + ' / ' + t + ' photos');
          bar(t ? f / t : 1);
        });
      })
      .then(function(lst){
        if(_etat.annule || !ov()) return;
        afficher(url, empQ, lst);
      })
      .catch(function(err){
        console.error('reco', err);
        if(!ov()) return;
        contenu('<p class="reco-aide" style="color:#B3261E;font-weight:700;">⚠️ La reconnaissance n\'a pas pu se lancer. Vérifie le réseau et réessaie.</p>'
          + '<button type="button" class="reco-btn reco-btn2" onclick="document.getElementById(\'reco-fichier\').click()">&#128247; Reprendre une photo</button>');
      });
  };

  function afficher(url, empQ, lst){
    // Meilleure photo de chaque client.
    var parClient = {};
    lst.forEach(function(r){
      var s = ressemblance(empQ, r.emp);
      var k = r.fiche.chemin;
      if(!parClient[k] || s > parClient[k].s) parClient[k] = { s: s, r: r };
    });
    var cl = Object.keys(parClient).map(function(k){ return parClient[k]; })
      .sort(function(a, b){ return b.s - a.s; }).slice(0, NB_RESULTATS);
    _etat.resultats = cl;
    var h = '<div class="reco-q"><img src="' + url + '" alt=""><div style="flex:1;">'
      + '<div class="reco-n">' + (cl.length ? 'Les ' + cl.length + ' clients qui ressemblent le plus' : 'Aucune photo de ramassage dans ce container') + '</div>'
      + '<div class="reco-d">' + lst.length + ' photo' + (lst.length > 1 ? 's' : '') + ' comparée' + (lst.length > 1 ? 's' : '') + '. Le plus probable est en haut. Touche un client pour ouvrir sa fiche.</div>'
      + '</div></div>';
    cl.forEach(function(o, i){
      var c = o.r.fiche.x.c || {};
      var info = [c.colis, c.by ? 'ajouté par ' + c.by : ''].filter(Boolean).join(' · ');
      h += '<div class="reco-it" onclick="recoOuvrirFiche(' + i + ')">'
        + '<img src="' + e(o.r.vig || '') + '" alt="">'
        + '<div style="flex:1;min-width:0;"><div class="reco-n">' + e(c.name || 'Client') + '</div>'
        + '<div class="reco-d">' + e(info) + '</div></div>'
        + '<div class="reco-rg">' + (i + 1) + '</div></div>';
    });
    h += '<button type="button" class="reco-btn reco-btn2" onclick="document.getElementById(\'reco-fichier\').click()">&#128247; Reprendre une photo</button>';
    contenu(h);
  }

  window.recoOuvrirFiche = function(i){
    var o = (_etat.resultats || [])[i];
    if(!o) return;
    var x = o.r.fiche.x, id = _etat.departId;
    // Cobey, 27/12 : « quand j'appuie sur retour, j'aimerais revenir sur les propositions au cas où si c'est pas
    // le bon ». On cache l'écran des propositions au lieu de le fermer ; il revient dès qu'on retourne au container.
    var ovl = ov(); if(ovl) ovl.style.display = 'none';
    _etat.retour = Date.now();
    greffeRetour();
    try{
      if(x.depot) depOuvrirFicheDepot(id, x.clientId);
      else if(x.france) depOuvrirFicheFranceDepuisDepart(x.clientId, id);
      else depOuvrirFicheClient(x.collecteId, x.clientId);
    }catch(err){ console.error('reco: fiche', err); }
  };

  var _greffe = false;
  function greffeRetour(){
    if(_greffe || typeof window.goTo !== 'function') return;
    _greffe = true;
    var ancien = window.goTo;
    window.goTo = function(ecran){
      var r = ancien.apply(this, arguments);
      if(_etat.retour){
        var o = ov();
        if(ecran === 's-depart-detail' && o && Date.now() - _etat.retour < 30 * 60000){ o.style.display = ''; _etat.retour = 0; }
        else if(!o || /^s-(home|espaces|departs|login)/.test(String(ecran))){ _etat.retour = 0; if(o) o.remove(); }
      }
      return r;
    };
  }

  // Pour les tests : comparaison directe de deux images.
  window._recoTest = { chargerModele: chargerModele, analyserSrc: analyserSrc, ressemblance: ressemblance };
})();
