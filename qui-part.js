/* qui-part.js — 01/01/2027 — bouton « 👤 Qui part ? » sur chaque camion d'une collecte (Dispatch) et dans la proposition Auto.
   Cobey : « des fois, un camion ne correspond pas à la bonne personne, on ne peut pas modifier » et « [Abdoulaye] veut attribuer un camion à un
   chauffeur externe avec un code, il peut pas », puis « ok vas-y ajoute le bouton ».
   On change QUI part (équipe, ou chauffeur externe avec son code) sans toucher à la tournée : clients, ordre, heures restent au camion.
   « Qui » = { name, externe, codeExterne, villeDepart }. Échanger deux camions = échanger ces champs. Le code d'un externe suit la personne :
   dct_codes_externe/<code>.camion est mis à jour ; un code remplacé est effacé (chauffeur.html le voit tout de suite). */
(function(){
  var ctx = null;   // { liste:[{k,nom,externe,code,ville,n,h,commence}], i, mode:'equipe'|'externe', fin:function(liste, texte) }
  function $(i){ return document.getElementById(i); }
  function e(t){ return _esc(t); }
  function defaut(k){ return 'Camion ' + (parseInt(String(k).replace(/\D/g, ''), 10) || 1); }
  function sansNom(n){ return !n || /^Camion \d+$/.test(n); }
  function noms(t){ return String(t || '').split('+').map(function(x){ return x.trim().toLowerCase(); }).filter(Boolean).sort(); }
  function propre(t){ return String(t || '').replace(/[<>"`\\]/g, '').replace(/\s+/g, ' ').trim(); }

  window.quiPartOuvrir = function(liste, i, fin, brouillon){
    ctx = { brouillon: !!brouillon, liste: liste, i: i, fin: fin, mode: liste[i].externe ? 'externe' : 'equipe' };
    var m = $('modal-qui-part'); if(!m){ m = document.createElement('div'); m.id = 'modal-qui-part'; m.className = 'modal-overlay'; m.style.zIndex = '100010'; document.body.appendChild(m); }
    dessiner(); openModal('modal-qui-part');
  };
  function dessiner(){
    var c = ctx.liste[ctx.i], ext = ctx.mode === 'externe', nom = sansNom(c.nom) || ext !== !!c.externe ? '' : c.nom;
    var seg = function(k, t){ var on = ctx.mode === k; return '<button type="button" onclick="quiPartMode(\'' + k + '\')" style="flex:1;border:0;border-radius:10px;padding:10px 4px;font:800 13.5px var(--font);cursor:pointer;background:' + (on ? '#fff' : 'transparent') + ';color:' + (on ? '#1a1a2e' : '#667') + ';' + (on ? 'box-shadow:0 1px 4px rgba(0,0,0,.18);' : '') + '">' + t + '</button>'; };
    var autres = ctx.liste.map(function(x, j){ return j === ctx.i ? '' : '<button type="button" onclick="quiPartEchanger(' + j + ')" style="border:0;border-radius:999px;background:#eceff5;color:#1a1a2e;padding:9px 13px;font:700 13px var(--font);cursor:pointer;">⇄ ' + e(x.nom) + '</button>'; }).join('');
    $('modal-qui-part').innerHTML = '<div class="modal-sheet" style="max-height:88vh;overflow:auto;">'
      + '<div style="font-size:18px;font-weight:800;color:#1a1a2e;">👤 Qui part ? · ' + e(c.nom) + '</div>'
      + '<div style="font-size:13px;color:#667;line-height:1.45;margin:4px 0 12px;">' + (c.n ? c.n + ' client' + (c.n > 1 ? 's' : '') + (c.hTxt ? ' · ' + e(c.hTxt) : '') + '. ' : '') + 'Les clients, l’ordre et les heures ne changent pas.</div>'
      + '<div style="display:flex;gap:4px;background:#e6e9f0;border-radius:12px;padding:3px;margin-bottom:12px;">' + seg('equipe', 'Équipe') + seg('externe', '🚚 Chauffeur externe') + '</div>'
      + (ext ? '' : '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">' + COLLABS.filter(function(x){ return x && !x.admin && !x.desactive; }).map(function(x){ return '<span class="pastille-collab" data-nom="' + e(x.name) + '" data-bg="' + e(x.bg) + '" data-color="' + e(x.color) + '" onclick="quiPartPastille(this)" style="font-size:13px;padding:8px 13px;border-radius:999px;background:#f2f2f2;color:#888;font-weight:700;cursor:pointer;border:2px solid transparent;">' + e(x.name) + '</span>'; }).join('') + '</div>')
      + '<input class="fi" id="qp-nom" maxlength="60" autocomplete="off" placeholder="' + (ext ? 'Prénom du chauffeur (ex. Amadou)' : 'Équipage (ex. Samba + Issyaka)') + '" value="' + e(nom) + '" oninput="quiPartSync()">'
      + (ext ? '<div style="font-size:12.5px;color:#667;margin-top:7px;line-height:1.4;">' + (c.externe && c.code ? 'Son code : <b>' + e(c.code) + '</b>. Un autre prénom = un nouveau code, l’ancien ne marche plus.' : (ctx.brouillon ? 'Son code et son lien arrivent après « Utiliser cette proposition ».' : 'L’appli crée son code et son lien, à lui envoyer sur WhatsApp.')) + '</div>' : '')
      + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px;"><button type="button" class="btn-sm btn-gray-sm" onclick="closeModal(\'modal-qui-part\')">Annuler</button><button type="button" class="btn-sm btn-green-sm" id="qp-ok" onclick="quiPartValider()">✅ Valider</button></div>'
      + (autres ? '<div style="border-top:1px solid #e3e6ee;margin-top:16px;padding-top:12px;"><div style="font-size:13px;font-weight:800;color:#1a1a2e;margin-bottom:8px;">Ou échanger avec un autre camion</div><div style="display:flex;gap:7px;flex-wrap:wrap;">' + autres + '</div></div>' : '')
      + '</div>';
    quiPartSync();
  }
  window.quiPartMode = function(m){ if(!ctx || ctx.mode === m) return; ctx.mode = m; dessiner(); };
  window.quiPartSync = function(){
    var v = ($('qp-nom') || {}).value || '', l = noms(v);
    [].forEach.call(document.querySelectorAll('#modal-qui-part .pastille-collab'), function(p){ (l.indexOf(p.getAttribute('data-nom').toLowerCase()) !== -1 ? _pastilleOn : _pastilleOff)(p); });
  };
  window.quiPartPastille = function(p){
    var i = $('qp-nom'), n = p.getAttribute('data-nom'), l = i.value.split('+').map(function(x){ return x.trim(); }).filter(Boolean), sans = l.filter(function(x){ return x.toLowerCase() !== n.toLowerCase(); });
    i.value = (sans.length === l.length ? l.concat([n]) : sans).join(' + '); quiPartSync();
  };
  function commence(l){ return !l.some(function(c){ return c.commence; }) || confirm('⚠️ Une tournée a déjà commencé.\n\nChanger quand même qui part ? Ce qui est déjà ramassé ne change pas.'); }
  function prendre(c, q){ c.nom = sansNom(q.nom) ? defaut(c.k) : q.nom; c.externe = !!q.externe; c.code = q.code || ''; c.ville = q.ville || ''; c.change = true; }
  window.quiPartEchanger = function(j){
    var a = ctx.liste[ctx.i], b = ctx.liste[j]; if(!b || !commence([a, b])) return;
    var qa = { nom: a.nom, externe: a.externe, code: a.code, ville: a.ville }, na = a.nom, nb = b.nom;
    prendre(a, b); prendre(b, qa); finir('a échangé <strong>' + e(na) + '</strong> et <strong>' + e(nb) + '</strong>');
  };
  window.quiPartValider = function(){
    var c = ctx.liste[ctx.i], ext = ctx.mode === 'externe', nom = propre(($('qp-nom') || {}).value);
    if(!nom){ showToastNew(ext ? '⚠️ Indique le prénom du chauffeur.' : '⚠️ Choisis qui part.'); return; }
    if(nom === c.nom && ext === !!c.externe && (!ext || c.code || c.change)){ closeModal('modal-qui-part'); return; }
    var l = noms(nom), pareil = -1, partage = '';
    ctx.liste.forEach(function(x, j){ if(j === ctx.i || !!x.externe !== ext) return; var y = noms(x.nom); if(y.join() === l.join()) pareil = j; else if(y.some(function(z){ return l.indexOf(z) !== -1; })) partage = x.nom; });
    if(pareil !== -1){ if(confirm('« ' + ctx.liste[pareil].nom + ' » a déjà un camion.\n\nÉchanger les deux camions ?')) quiPartEchanger(pareil); return; }
    if(partage && !confirm('Il y a déjà cette personne dans le camion « ' + partage + ' ».\n\nContinuer quand même ?')) return;
    if(!commence([c])) return;
    var avant = c.nom; prendre(c, { nom: nom, externe: ext }); c.nom = nom;
    finir('a mis ' + (ext ? 'le chauffeur externe ' : '') + '<strong>' + e(nom) + '</strong> à la place de <strong>' + e(avant) + '</strong>', ext ? c : null);
  };
  function finir(texte, neuf){ var x = ctx; ctx = null; closeModal('modal-qui-part'); x.fin(x.liste, texte, neuf); }

  /* ---------- écriture (camions d'une collecte) ---------- */
  function codeLibre(pris){   // un code déjà utilisé par une autre tournée n'est jamais repris
    var c = String(1000 + Math.floor(Math.random() * 9000)); if(pris[c]) return codeLibre(pris); pris[c] = 1;
    return db.ref('dct_codes_externe/' + c).once('value').then(function(s){ return s && s.val() ? codeLibre(pris) : c; });
  }
  // 1) les codes manquants ; 2) quiPartPoser : tout le reste d'un coup, sans attente entre la mémoire et la base
  window.quiPartCodes = function(liste){
    if(!db || !firebaseReady) return Promise.reject(new Error('connexion indisponible'));
    var pris = {}, neufs = [];
    return liste.filter(function(c){ return c.change && c.externe && !c.code; }).reduce(function(p, c){ return p.then(function(){ return codeLibre(pris).then(function(x){ c.code = x; neufs.push({ nom: c.nom, code: x }); }); }); }, Promise.resolve()).then(function(){ return neufs; });
  };
  // liste : [{ k, nom, externe, code, ville, change }] ; tout : écrire tout le dispatch de la collecte (mode Auto : clients et heures viennent de changer)
  window.quiPartPoser = function(liste, tout){
    var col = currentCollecteId, D = dispatchParCollecte[col] || {}, T = D.trucks || {}, maj = {}, anciens = {}, gardes = {};
    var l = liste.filter(function(c){ return c.change && T[c.k]; });
    l.forEach(function(c){ if(T[c.k].codeExterne) anciens[T[c.k].codeExterne] = 1; });
    l.forEach(function(c){
      var t = T[c.k], b = 'dct/dispatch/' + col + '/trucks/' + c.k + '/';
      t.name = c.nom; t.externe = !!c.externe; t.codeExterne = c.externe ? c.code : ''; t.villeDepart = c.externe && c.ville ? c.ville : null;
      if(!tout) ['name', 'externe', 'codeExterne', 'villeDepart'].forEach(function(f){ maj[b + f] = t[f]; });
      if(c.externe){ gardes[c.code] = 1; maj['dct_codes_externe/' + c.code] = { collecteId: col, camion: c.k, nom: c.nom, ts: Date.now() }; }
    });
    Object.keys(anciens).forEach(function(x){ if(!gardes[x]) maj['dct_codes_externe/' + x] = null; });
    try{ if(window._depFutsRenommerCamions) window._depFutsRenommerCamions(l, maj); }catch(x){ console.error('qui part : fûts', x); }
    if(tout) maj['dct/dispatch/' + col] = JSON.parse(JSON.stringify(D));
    window._lastWriteTime = Date.now(); sauvegarder();
    return db.ref().update(maj);
  };
  window.quiPartMontrerCodes = function(codes){
    if(!codes.length) return;
    var m = $('modal-qp-codes'); if(!m){ m = document.createElement('div'); m.id = 'modal-qp-codes'; m.className = 'modal-overlay'; m.style.zIndex = '100011'; document.body.appendChild(m); }
    m.innerHTML = '<div class="modal-sheet" style="max-height:88vh;overflow:auto;text-align:center;"><div style="font-size:17px;font-weight:800;color:#1a1a2e;margin-bottom:12px;">🚚 Code du chauffeur</div>' + codes.map(function(c){
      return '<div style="background:#F5F6FC;border-radius:14px;padding:14px;margin-bottom:12px;"><div style="font-size:14px;font-weight:700;color:#1a1a2e;">' + e(c.nom) + '</div><div style="font-size:30px;font-weight:800;color:#1a237e;letter-spacing:.15em;margin:4px 0 10px;">' + e(c.code) + '</div><button type="button" class="btn-sm btn-green-sm" style="width:100%;" onclick="_depCopierLienExterne(\'' + e(c.nom).replace(/&#39;|'/g, '’') + '\',\'' + e(c.code) + '\')">📋 Copier le lien + code</button></div>'; }).join('')
      + '<button type="button" class="btn-sm btn-gray-sm" style="width:100%;" onclick="closeModal(\'modal-qp-codes\')">Fermer</button></div>';
    openModal('modal-qp-codes');
  };
  function bornes(t){ var h = (t.clients || []).map(function(i){ return (t.hours || {})[i]; }).filter(Boolean); return h.length ? h[0] + (h.length > 1 ? ' → ' + h[h.length - 1] : '') : ''; }
  function camions(){
    var T = getTrucks(); return Object.keys(T).map(function(k){ var t = T[k], plein = function(x){ return !!x && Object.keys(x).length > 0; };
      return { k: k, nom: t.name || defaut(k), externe: !!t.externe, code: t.codeExterne || '', ville: t.villeDepart || '', n: (t.clients || []).length, hTxt: bornes(t), commence: plein(t.validated) || plein(t.refused) || plein(t.chauffeurStatuts) }; });
  }
  window.quiPart = function(k){
    if(isLocked()){ showToastNew('⚠️ Cette collecte est terminée.'); return; }
    var l = camions(), i = l.map(function(c){ return c.k; }).indexOf(k); if(i < 0) return;
    quiPartOuvrir(l, i, function(liste, texte, neuf){
      if(window._depFutsDuCamion && neuf && window._depFutsDuCamion(neuf.k) && !confirm('🛢️ Ce camion a aussi des fûts à livrer. Le chauffeur externe ne les voit pas sur son lien.\n\nContinuer quand même ?')) return;
      quiPartCodes(liste).then(function(codes){ return quiPartPoser(liste).then(function(){ return codes; }); }).then(function(codes){
        addActivity('👤', currentUser.bg, '<strong style="color:' + currentUser.color + '">' + currentUser.name + '</strong> ' + texte + _sufColl(), "À l'instant");
        renderDispatchTab();
        if(codes.length) quiPartMontrerCodes(codes); else showToastNew('✅ C’est noté, la tournée n’a pas changé.');
      }).catch(function(x){ console.error('qui part', x); showToastNew('❌ Pas enregistré : ' + ((x && x.message) || 'connexion')); });
    });
  };
  /* « Annuler » sur la carte remet les clients comme avant, pas les personnes : sinon un chauffeur externe retrouverait un vieux code effacé. */
  var orig = window.annulerDerniereAction;
  window.annulerDerniereAction = function(){
    var col = currentCollecteId, av = {}, T = (dispatchParCollecte[col] || {}).trucks || {}, codes = {};
    Object.keys(T).forEach(function(k){ av[k] = { name: T[k].name, externe: !!T[k].externe, codeExterne: T[k].codeExterne || '', villeDepart: T[k].villeDepart || null }; if(T[k].codeExterne) codes[T[k].codeExterne] = 1; });
    var haut = _mapHistorique[_mapHistorique.length - 1]; if(haut && haut.dispatch){ var S = haut.dispatch.trucks || {}; Object.keys(S).forEach(function(k){ if(av[k]) Object.assign(S[k], av[k]); if(S[k].codeExterne) delete codes[S[k].codeExterne]; }); if(firebaseReady && db) Object.keys(codes).forEach(function(x){ db.ref('dct_codes_externe/' + x).remove(); }); }
    return orig.apply(this, arguments);
  };
})();
