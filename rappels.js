/* ═══════════════════════════════════════════════════════════
   DCT — Case « À rappeler » · rappels.js · 29/11/2026
   Cobey : « une nouvelle case dédiée à faire des rappels à des clients : des clients contactent les collaborateurs mais n'envoient pas tout de suite ou ne
   valident pas (chargement trop long, prix pas d'accord…). On les inscrit, et une semaine ou deux avant le départ du container, quelqu'un les rappelle et
   essaie de les rattraper » ; « tout le monde peut inscrire, on met le nom de celui qui a inscrit » ; « celui qui rappelle doit laisser sa trace
   automatiquement, il ne peut pas quitter sans l'avoir mise, pour qu'un autre ne rappelle pas le même client » ; « on n'aura pas forcément le nom : seul le
   numéro compte ».
   Données : dct_rappels/<id> = { tel, prenom, nom, motif, envoi, prixPropose, prixVoulu, note, rappelAvant, par, parId, creeLe,
     statut: 'a_rappeler' | 'en_appel' | 'clos', appel: { par, parId, debut } (verrou), tentatives, resultat, h: { <t>: trace } }
   Parcours : inscrire → « Je le rappelle » (verrou : un seul à la fois) → fenêtre d'appel qu'on ne peut fermer qu'en choisissant un résultat
   (✅ il envoie · 🔁 plus tard · 📵 pas de réponse · ❌ pas intéressé) → trace automatique (qui, quand, résultat, note).
   « Il envoie » ouvre la fiche client de la collecte choisie, déjà remplie ; le client compte pour celui qui l'inscrit (donc celui qui a rappelé).
   ═══════════════════════════════════════════════════════════ */
(function(){
  'use strict';
  var K = 'dct_rappels', DUREE_VERROU = 2 * 3600 * 1000;
  var data = {}, ecoute = false, onglet = 'a', ouvertDetail = '', ov = null, ovId = '', ovEtape = '', suspendu = false;
  var MOTIFS = { loin: 'Prochain chargement trop loin', prix: 'Prix pas d’accord', hesite: 'Il hésite', autre: 'Autre' };
  var RAISONS = { cher: 'Trop cher', loin: 'Chargement trop loin', ailleurs: 'A trouvé ailleurs', plusbesoin: 'N’a plus besoin', autre: 'Autre' };

  function esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function $(id){ return document.getElementById(id); }
  function user(){ return window.currentUser || {}; }
  function moi(){ var u = user(); return { id: u.id || '', nom: u.name || u.id || '' }; }
  function estDir(){ var u = user(); return !!(u.admin || u.patron); }
  function auj(){ try{ return new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' }); }catch(e){ return new Date().toISOString().slice(0, 10); } }
  function jours(iso){ var p = String(iso || '').split('-'); return p.length === 3 ? Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000 : NaN; }
  function isoPlus(iso, n){ return new Date((jours(iso) + n) * 86400000).toISOString().slice(0, 10); }
  function dateFr(iso){ var p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] : ''; }
  function tsFr(ts){ try{ var d = new Date(ts); return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', timeZone: 'Europe/Paris' }) + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }); }catch(e){ return ''; } }
  function chiffres(t){ return String(t || '').replace(/\D/g, ''); }
  function memeTel(a, b){ var x = chiffres(a), y = chiffres(b); if(x.length < 6 || y.length < 6) return false; return x.slice(-9) === y.slice(-9); }
  function nomAff(r){ var n = ((r.prenom || '') + ' ' + (r.nom || '')).trim(); return n || 'Client sans nom'; }
  function toast(m){ try{ showToastNew(m); }catch(e){ try{ alert(m); }catch(x){} } }
  function ref(id){ return window.db.ref(K + (id ? '/' + id : '')); }
  // La personne est-elle VRAIMENT connectée ? (firebaseReady est vrai dès le démarrage de l'appli : sans ce test, l'écoute se posait avant le code PIN, était refusée et ne repartait jamais.)
  function connecte(){
    try{
      var a = document.querySelector('.screen.active'); if(!a || a.id === 's-login') return false;
      if(window.firebase && typeof firebase.auth === 'function'){ var au = firebase.auth(); if(au && 'currentUser' in au) return !!au.currentUser; }
    }catch(e){}
    return true;
  }
  function pret(){ return !!(window.db && window.firebaseReady && user().id && connecte()); }
  function liste(){ return Object.keys(data).map(function(k){ var r = data[k]; if(r && typeof r === 'object'){ r.id = k; return r; } return null; }).filter(Boolean); }
  function enAppelPar(r){ return r.statut === 'en_appel' && r.appel; }
  function monAppel(){ var m = moi(); return liste().filter(function(r){ return enAppelPar(r) && r.appel.parId === m.id; })[0] || null; }
  function trace(cur, e){ cur.h = cur.h || {}; var k = 't' + Date.now() + Math.floor(Math.random() * 100); e.ts = Date.now(); cur.h[k] = e; }
  function traces(r){ var h = r.h || {}; return Object.keys(h).map(function(k){ return h[k]; }).sort(function(a, b){ return (a.ts || 0) - (b.ts || 0); }); }

  /* ---------- date de rappel proposée : la veille du départ du prochain container ---------- */
  function prochainDepart(){
    var dd = window.departsData || {}, a = auj(), best = '';
    Object.keys(dd).forEach(function(k){ var o = dd[k]; if(!o || typeof o !== 'object' || o.statut !== 'preparation' || o.special === 'depot' || (o.pays || 'SN') !== 'SN' || !o.dateDepart) return;
      if(String(o.dateDepart) >= a && (!best || String(o.dateDepart) < best)) best = String(o.dateDepart); });
    return best;
  }
  function dateRappelDefaut(){ var d = prochainDepart(), a = auj(); if(!d) return isoPlus(a, 10); var v = isoPlus(d, -1); return v < a ? a : v; }
  function joursAvantDepart(){ var d = prochainDepart(); if(!d) return null; var n = Math.round(jours(d) - jours(auj())); return n; }

  /* ---------- écoute Firebase ---------- */
  function demarrer(){
    if(ecoute || !pret()) return; ecoute = true;
    try{ ref().on('value', function(s){ data = s.val() || {}; majSous(); try{ rendre(); }catch(e){} surveiller(); }, function(e){ console.error('rappels : lecture', e); ecoute = false; }); }catch(e){ console.error('rappels', e); }
  }
  if(typeof window._demarrerEcoutesApresPin === 'function'){
    var orig = window._demarrerEcoutesApresPin;
    window._demarrerEcoutesApresPin = function(){ var r = orig.apply(this, arguments); setTimeout(demarrer, 800); return r; };
  }
  setInterval(function(){ demarrer(); surveiller(); }, 3000);

  /* ---------- compteur sur la case de l'accueil ---------- */
  function majSous(){
    try{
      var el = $('dep-case-sub-rappel'); if(!el) return;
      var l = liste().filter(function(r){ return r.statut === 'a_rappeler' || r.statut === 'en_appel'; });
      var urgent = l.filter(function(r){ return r.rappelAvant && String(r.rappelAvant) <= auj(); }).length;
      var decider = l.filter(function(r){ return r.statut === 'a_rappeler' && (r.tentatives || 0) >= 3; }).length;
      el.innerHTML = l.length === 0 ? 'Aucun client<br>à rappeler' : '<b style="color:#C0392B;">' + l.length + '</b> à rappeler' + (urgent ? '<br><span style="color:#C0392B;font-weight:800;">' + urgent + ' urgent' + (urgent > 1 ? 's' : '') + '</span>' : '') + (decider ? '<br><span style="color:#B45A00;font-weight:800;">' + decider + ' à décider</span>' : '');
    }catch(e){}
  }
  window._rappelsSousTitre = majSous;

  /* ---------- écran de la case ---------- */
  function ecran(){
    var e = $('s-rappels'); if(e) return e;
    e = document.createElement('div'); e.className = 'screen'; e.id = 's-rappels';
    e.innerHTML = '<div class="header"><button class="btn-back" onclick="goTo(\'s-espaces\');try{depRenderEspaces()}catch(e){}">&larr; Espaces</button>'
      + '<div class="h-title">À rappeler</div><div style="width:60px;"></div></div><div class="content"><div id="rp-page"></div></div>';
    var frere = $('s-dep-futs') || $('s-espaces');
    (frere && frere.parentNode ? frere.parentNode : document.body).appendChild(e);
    return e;
  }
  window.depOuvrirEspaceRappels = function(){
    try{ if(typeof window._depPeutCase === 'function' && !window._depPeutCase('rappel')){ toast('⛔ Réservé.'); return; } }catch(e){}
    ecran(); demarrer(); onglet = 'a'; ouvertDetail = '';
    try{ goTo('s-rappels'); }catch(e){ console.error(e); }
    rendre();
  };
  function carteHtml(r){
    var lock = enAppelPar(r), mien = lock && r.appel.parId === moi().id;
    var perdu = lock && (Date.now() - (r.appel.debut || 0) > DUREE_VERROU);
    var urgent = r.statut === 'a_rappeler' && r.rappelAvant && String(r.rappelAvant) <= auj();
    var nbApp = traces(r).filter(function(e){ return e.type === 'resultat'; }).length;
    var decider = r.statut === 'a_rappeler' && (r.tentatives || 0) >= 3, refusRappel = r.statut === 'clos' && r.resultat === 'refus' && nbApp >= 2;
    var h = '<div class="rp-carte' + (urgent || decider ? ' urg' : '') + '" data-rp="' + esc(r.id) + '"><div class="rp-l1"><b>' + esc(nomAff(r)) + '</b>' + (r.tentatives ? '<span class="rp-chip o">' + r.tentatives + ' tentative' + (r.tentatives > 1 ? 's' : '') + '</span>' : '') + '</div>'
      + '<div class="rp-tel">📞 ' + esc(r.tel || '—') + '</div>'
      + '<div class="rp-l2"><span class="rp-chip">' + esc(MOTIFS[r.motif] || 'Motif non précisé') + '</span>' + (r.envoi ? ' <span>📦 ' + esc(r.envoi) + '</span>' : '') + '</div>'
      + ((r.prixPropose || r.prixVoulu) ? '<div class="rp-l2">💶 ' + (r.prixPropose ? 'proposé ' + esc(r.prixPropose) + ' €' : '') + (r.prixPropose && r.prixVoulu ? ' · ' : '') + (r.prixVoulu ? 'il voulait ' + esc(r.prixVoulu) + ' €' : '') + '</div>' : '')
      + '<div class="rp-l3">Inscrit par <b>' + esc(r.par || '?') + '</b> le ' + esc(tsFr(r.creeLe)) + (r.rappelAvant && r.statut !== 'clos' ? ' · à rappeler avant le <b>' + esc(dateFr(r.rappelAvant)) + '</b>' : '') + '</div>';
    if(lock){
      h += '<div class="rp-lock' + (perdu ? ' pb' : '') + '">' + (perdu ? '⚠️ Résultat manquant · appelé par ' : '📞 ') + '<b>' + esc(mien ? 'Toi' : r.appel.par) + '</b>' + (perdu ? '' : ' l’appelle depuis ' + esc(tsFr(r.appel.debut))) + (mien ? ' · note le résultat' : '') + '</div>';
      h += mien ? '<button type="button" class="rp-btn" data-rp-appel="' + esc(r.id) + '">Noter le résultat de l’appel</button>' : (estDir() ? '<button type="button" class="rp-btn g" data-rp-liberer="' + esc(r.id) + '">Libérer la fiche</button>' : '<button type="button" class="rp-btn g" disabled>Déjà en cours d’appel</button>');
    } else if(r.statut === 'a_rappeler'){
      h += '<button type="button" class="rp-btn" data-rp-prendre="' + esc(r.id) + '">📞 Je le rappelle</button>';
    } else {
      h += '<div class="rp-fin">' + (r.resultat === 'envoie' ? '✅ A envoyé' + (r.cliCol ? ' · client créé dans la collecte' : '') : '❌ Pas intéressé' + (r.raison ? ' · ' + esc(RAISONS[r.raison] || r.raison) : '')) + '</div>';
    }
    if(decider) h += '<div class="rp-lock pb">⚠️ ' + r.tentatives + ' tentatives sans réponse : à supprimer ou à garder ?</div>';
    if(refusRappel) h += '<div class="rp-lock pb">⚠️ Refus encore après rappel : à supprimer ?</div>';
    // supprimable par tout le monde : « pas intéressé » ou au moins une tentative sans réponse (jamais en cours d'appel, ni un client qui a envoyé)
    if((r.statut === 'a_rappeler' && (r.tentatives || 0) >= 1) || (r.statut === 'clos' && r.resultat === 'refus')) h += '<button type="button" class="rp-btn g" data-rp-suppr="' + esc(r.id) + '">🗑️ Supprimer cette fiche</button>';
    return h + '</div>';
  }
  function pageHtml(){
    var l = liste(), aR = l.filter(function(r){ return r.statut !== 'clos'; }), cl = l.filter(function(r){ return r.statut === 'clos'; });
    aR.sort(function(a, b){ return String(a.rappelAvant || '9').localeCompare(String(b.rappelAvant || '9')) || (b.tentatives || 0) - (a.tentatives || 0) || (a.creeLe || 0) - (b.creeLe || 0); });
    cl.sort(function(a, b){ return (b.clos || b.creeLe || 0) - (a.clos || a.creeLe || 0); });
    var n = joursAvantDepart();
    var h = '<button type="button" class="rp-nouveau" id="rp-nouveau">＋ Inscrire un client à rappeler</button>'
      + (n !== null ? '<div class="rp-dep">🚛 Prochain départ de container dans <b>' + n + ' jour' + (n > 1 ? 's' : '') + '</b></div>' : '')
      + '<div class="rp-seg"><button type="button" data-rp-onglet="a" class="' + (onglet === 'a' ? 'on' : '') + '">À rappeler (' + aR.length + ')</button><button type="button" data-rp-onglet="c" class="' + (onglet === 'c' ? 'on' : '') + '">Rappelés (' + cl.length + ')</button></div>';
    var src = onglet === 'a' ? aR : cl;
    h += src.length ? src.map(carteHtml).join('') : '<div class="rp-vide">' + (onglet === 'a' ? 'Aucun client à rappeler pour le moment.' : 'Aucun client rappelé pour le moment.') + '</div>';
    return h;
  }
  function rendre(){
    var z = $('rp-page'); if(!z) return;
    var a = document.querySelector('.screen.active'); if(!a || a.id !== 's-rappels') return;
    var h = pageHtml(); if(z.getAttribute('data-sig') === h) return; z.setAttribute('data-sig', h); z.innerHTML = h;
  }

  /* ---------- supprimer (tout le monde) : la fiche part dans la Corbeille de 30 jours ---------- */
  function supprimer(id){
    var r = data[id]; if(!r || !pret()) return;
    if(r.statut === 'en_appel'){ toast('📞 Cette fiche est en cours d’appel.'); return; }
    if(r.statut === 'clos' && r.resultat === 'envoie'){ toast('✅ Ce client a envoyé : la fiche reste en historique.'); return; }
    if(!window.confirm('Supprimer la fiche de ' + nomAff(r) + ' (' + (r.tel || '') + ') ? Elle reste 30 jours dans la Corbeille.')) return;
    var raison = r.statut === 'clos' ? 'pas intéressé' : (r.tentatives || 0) + ' tentative' + ((r.tentatives || 0) > 1 ? 's' : '') + ' sans réponse';
    var copie = JSON.parse(JSON.stringify(r)); delete copie.id;
    try{ if(typeof window._depCorbeille === 'function') window._depCorbeille('rappel', id, { titre: nomAff(r) + ' · ' + (r.tel || ''), sous: 'À rappeler · ' + raison, conteneur: '', ecritures: [{ p: K + '/' + id, v: copie }] }); }catch(e){ console.error('rappels : corbeille', e); }
    ref(id).remove().then(function(){
      try{ var u = user(); if(typeof addActivity === 'function') addActivity('🗑️', u.bg, '<strong style="color:' + (u.color || '#333') + '">' + esc(moi().nom) + '</strong> a supprimé la fiche à rappeler <strong>' + esc(nomAff(r)) + '</strong> (' + esc(r.tel || '') + ') — ' + raison); }catch(e){}
      toast('🗑️ Fiche supprimée (Corbeille 30 jours)');
    }).catch(function(e){ toast('❌ Échec : ' + ((e && e.message) || 'refusé')); });
  }

  /* ---------- fenêtres ---------- */
  function fermer(){ if(ov){ ov.remove(); ov = null; } ovId = ''; ovEtape = ''; }
  function fenetre(html, bloquante){
    if(ov) ov.remove();
    ov = document.createElement('div'); ov.className = 'rp-ov'; ov.setAttribute('role', 'dialog');
    ov.innerHTML = '<div class="rp-pop">' + html + '</div>';
    if(!bloquante) ov.addEventListener('click', function(e){ if(e.target === ov) fermer(); });
    document.body.appendChild(ov); return ov;
  }
  function champ(id, lib, val, type, ph){ return '<label class="rp-lb" for="' + id + '">' + lib + '</label><input class="rp-in" id="' + id + '" type="' + (type || 'text') + '" value="' + esc(val || '') + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + (type === 'number' ? ' inputmode="decimal"' : '') + '>'; }
  function selectMotif(val){ return '<label class="rp-lb" for="rp-motif">Pourquoi il n’a pas validé</label><select class="rp-in" id="rp-motif"><option value="">— choisir —</option>' + Object.keys(MOTIFS).map(function(k){ return '<option value="' + k + '"' + (val === k ? ' selected' : '') + '>' + MOTIFS[k] + '</option>'; }).join('') + '</select>'; }
  function val(id){ var e = $(id); return e ? String(e.value || '').trim() : ''; }

  /* ---------- inscrire ---------- */
  function ouvrirInscription(){
    fenetre('<h2>📞 Client à rappeler</h2><div class="rp-aide">Seul le numéro est obligatoire : le reste, remplis ce que tu sais.</div>'
      + champ('rp-tel', 'Téléphone *', '', 'tel', 'ex. 06 12 34 56 78') + champ('rp-prenom', 'Prénom', '') + champ('rp-nom', 'Nom', '') + selectMotif('')
      + champ('rp-envoi', 'Ce qu’il voulait envoyer', '', 'text', 'ex. 2 cartons + 1 fût') + champ('rp-pp', 'Prix proposé (€)', '', 'number') + champ('rp-pv', 'Prix qu’il voulait (€)', '', 'number')
      + '<label class="rp-lb" for="rp-note">Note</label><textarea class="rp-in" id="rp-note" rows="3" placeholder="Tout ce qui aidera à le rappeler"></textarea>'
      + champ('rp-date', 'À rappeler avant le', dateRappelDefaut(), 'date')
      + '<div class="rp-aide">Inscrit par <b>' + esc(moi().nom) + '</b></div>'
      + '<button type="button" class="rp-btn" id="rp-enreg">Enregistrer</button><button type="button" class="rp-btn g" id="rp-annul">Annuler</button>', false);
    $('rp-annul').onclick = fermer; $('rp-enreg').onclick = function(){ enregistrer(false); };
  }
  function doublon(tel){
    var res = liste().filter(function(r){ return r.statut !== 'clos' && memeTel(r.tel, tel); })[0];
    if(res) return 'Ce numéro est déjà dans la liste (inscrit par ' + (res.par || '?') + ' le ' + tsFr(res.creeLe) + ').';
    try{
      var ct = typeof getAllContacts === 'function' ? getAllContacts() : [];
      var c = ct.filter(function(x){ return memeTel(x.tel, tel) || memeTel(x.tel2, tel); })[0];
      if(c) return 'Ce numéro correspond à un client déjà dans l’appli : ' + (c.name || ((c.prenom || '') + ' ' + (c.nom || ''))).trim() + '.';
    }catch(e){}
    return '';
  }
  function enregistrer(force){
    if(!pret()){ toast('⚠️ Connexion indisponible, réessaie.'); return; }
    var tel = val('rp-tel'); if(chiffres(tel).length < 6){ toast('⚠️ Écris le numéro de téléphone.'); return; }
    var d = force ? '' : doublon(tel);
    if(d){
      var b = $('rp-enreg'); if(b){ b.textContent = 'Inscrire quand même'; b.onclick = function(){ enregistrer(true); }; }
      var a = ov && ov.querySelector('.rp-alerte'); if(!a){ a = document.createElement('div'); a.className = 'rp-alerte'; ov.querySelector('.rp-pop').insertBefore(a, ov.querySelector('.rp-pop').firstChild.nextSibling); }
      a.textContent = '⚠️ ' + d + ' Vérifie avant d’inscrire une deuxième fois.'; return;
    }
    var m = moi(), id = 'rp_' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    var r = { tel: tel, prenom: val('rp-prenom'), nom: val('rp-nom'), motif: val('rp-motif'), envoi: val('rp-envoi'), prixPropose: val('rp-pp'), prixVoulu: val('rp-pv'), note: val('rp-note'),
      rappelAvant: val('rp-date') || dateRappelDefaut(), par: m.nom, parId: m.id, creeLe: Date.now(), statut: 'a_rappeler', tentatives: 0 };
    trace(r, { q: m.nom, qId: m.id, type: 'inscrit', note: r.note });
    ref(id).set(r).then(function(){ toast('✅ Client inscrit : ' + nomAff(r)); fermer(); }).catch(function(e){ toast('❌ Échec : ' + ((e && e.message) || 'écriture refusée')); });
  }

  /* ---------- prendre / libérer ---------- */
  function prendre(id){
    if(!pret()) { toast('⚠️ Connexion indisponible, réessaie.'); return; }
    var m = moi(), pris = false;
    ref(id).transaction(function(cur){
      if(!cur) return cur;
      if(cur.statut === 'clos') return undefined;
      if(cur.statut === 'en_appel' && cur.appel && cur.appel.parId !== m.id) return undefined;
      if(cur.statut === 'en_appel' && cur.appel && cur.appel.parId === m.id){ pris = true; return cur; }
      cur.statut = 'en_appel'; cur.appel = { par: m.nom, parId: m.id, debut: Date.now() }; trace(cur, { q: m.nom, qId: m.id, type: 'prise' }); pris = true; return cur;
    }).then(function(res){
      if(res && res.committed && pris){ data[id] = res.snapshot.val(); ouvrirAppel(id); }
      else { var r = res && res.snapshot ? res.snapshot.val() : null; toast(r && r.appel ? '📞 ' + r.appel.par + ' est déjà en train de l’appeler.' : '⚠️ Impossible de prendre cette fiche.'); }
    }).catch(function(e){ toast('❌ Échec : ' + ((e && e.message) || 'refusé')); });
  }
  function liberer(id){
    if(!estDir()) return; if(!window.confirm('Libérer cette fiche ? La personne qui l’appelait perd le verrou.')) return;
    var m = moi();
    ref(id).transaction(function(cur){ if(!cur || cur.statut !== 'en_appel') return cur; var ancien = cur.appel ? cur.appel.par : ''; cur.statut = 'a_rappeler'; cur.appel = null; trace(cur, { q: m.nom, qId: m.id, type: 'libere', note: 'Fiche libérée (appel de ' + ancien + ' sans résultat noté)' }); return cur; })
      .then(function(){ toast('✅ Fiche libérée'); }).catch(function(e){ toast('❌ ' + ((e && e.message) || 'refusé')); });
  }

  /* ---------- fenêtre d'appel : impossible de la quitter sans résultat ---------- */
  function histoHtml(r){
    var t = traces(r); if(!t.length) return '';
    var lib = { inscrit: 'a inscrit le client', prise: 'a pris la fiche', libere: 'fiche libérée', complete: 'a complété la fiche' };
    return '<div class="rp-lb">Historique</div>' + t.map(function(e){
      var txt = e.type === 'resultat' ? ({ envoie: '✅ il envoie', plus_tard: '🔁 à rappeler plus tard', pas_reponse: '📵 pas de réponse', refus: '❌ pas intéressé' }[e.r] || e.r) : (lib[e.type] || e.type);
      return '<div class="rp-h"><b>' + esc(e.q || '') + '</b> · ' + esc(tsFr(e.ts)) + ' · ' + txt + (e.note ? '<div class="rp-hn">' + esc(e.note) + '</div>' : '') + '</div>'; }).join('');
  }
  function ouvrirAppel(id){
    var r = data[id]; if(!r) return; ovId = id; ovEtape = 'choix';
    var w = chiffres(r.tel);
    fenetre('<h2>📞 ' + esc(nomAff(r)) + '</h2><div class="rp-tel gros">' + esc(r.tel || '') + '</div>'
      + '<div class="rp-ligne"><a class="rp-btn" href="tel:' + esc(r.tel || '') + '">📞 Appeler</a>' + (w ? '<a class="rp-btn g" href="https://wa.me/' + (w.length === 10 && w.charAt(0) === '0' ? '33' + w.slice(1) : w) + '" target="_blank" rel="noopener">💬 WhatsApp</a>' : '') + '</div>'
      + '<div class="rp-resume">' + (r.motif ? '<div>❓ ' + esc(MOTIFS[r.motif] || r.motif) + '</div>' : '') + (r.envoi ? '<div>📦 ' + esc(r.envoi) + '</div>' : '')
      + ((r.prixPropose || r.prixVoulu) ? '<div>💶 ' + (r.prixPropose ? 'proposé ' + esc(r.prixPropose) + ' €' : '') + (r.prixPropose && r.prixVoulu ? ' · ' : '') + (r.prixVoulu ? 'il voulait ' + esc(r.prixVoulu) + ' €' : '') + '</div>' : '')
      + (r.note ? '<div>📝 ' + esc(r.note) + '</div>' : '') + '<div class="rp-aide">Inscrit par <b>' + esc(r.par || '?') + '</b> le ' + esc(tsFr(r.creeLe)) + '</div></div>'
      + '<div class="rp-lb">Complète la fiche pendant l’appel</div>' + champ('rp-c-prenom', 'Prénom', r.prenom) + champ('rp-c-nom', 'Nom', r.nom) + champ('rp-c-envoi', 'Ce qu’il envoie', r.envoi) + champ('rp-c-pp', 'Prix proposé (€)', r.prixPropose, 'number')
      + histoHtml(r)
      + '<div class="rp-bloque">Tu dois choisir un résultat pour fermer cette fiche. Ton nom et l’heure de l’appel sont enregistrés automatiquement.</div>'
      + '<div id="rp-choix"><button type="button" class="rp-res v" data-rp-res="envoie">✅ Il envoie</button><button type="button" class="rp-res" data-rp-res="plus_tard">🔁 À rappeler plus tard</button><button type="button" class="rp-res" data-rp-res="pas_reponse">📵 Pas de réponse</button><button type="button" class="rp-res r" data-rp-res="refus">❌ Pas intéressé</button></div>'
      + '<div id="rp-suite"></div>', true);
  }
  function completions(){ return { prenom: val('rp-c-prenom'), nom: val('rp-c-nom'), envoi: val('rp-c-envoi'), prixPropose: val('rp-c-pp') }; }
  function choisirResultat(res){
    var s = $('rp-suite'), r = data[ovId]; if(!s || !r) return; ovEtape = res;
    var note = '<label class="rp-lb" for="rp-rnote">Note de l’appel</label><textarea class="rp-in" id="rp-rnote" rows="2" placeholder="Ce qui a été dit"></textarea>';
    var cols = (typeof colsN === 'function' ? colsN() : (window.collectes || [])).filter(function(c){ return c && (c.statut === 'a_venir' || c.statut === 'en_cours'); });
    var h = '';
    if(res === 'envoie'){
      h = '<div class="rp-lb">Dans quelle collecte ?</div><select class="rp-in" id="rp-col">' + (cols.length ? cols.map(function(c){ return '<option value="' + esc(c.id) + '">' + esc(c.date || c.id) + (c.statut === 'en_cours' ? ' (en cours)' : '') + '</option>'; }).join('') : '<option value="">Aucune collecte à venir</option>') + '</select>'
        + '<div class="rp-aide">La fiche client s’ouvre, déjà remplie. Tu la complètes (adresse, code postal…) et tu valides : le client est compté pour toi.</div>' + note;
    } else if(res === 'plus_tard'){
      h = champ('rp-rdate', 'Rappeler avant le', isoPlus(auj(), 7), 'date') + note;
    } else if(res === 'pas_reponse'){
      h = '<div class="rp-aide">La fiche revient en haut de la liste avec « ' + ((r.tentatives || 0) + 1) + ' tentative' + ((r.tentatives || 0) + 1 > 1 ? 's' : '') + ' ».</div>' + note;
    } else {
      h = '<label class="rp-lb" for="rp-raison">Pourquoi ?</label><select class="rp-in" id="rp-raison"><option value="">— choisir —</option>' + Object.keys(RAISONS).map(function(k){ return '<option value="' + k + '">' + RAISONS[k] + '</option>'; }).join('') + '</select>' + note;
    }
    s.innerHTML = h + '<button type="button" class="rp-btn" id="rp-valider">Valider ce résultat</button><button type="button" class="rp-btn g" id="rp-retour">← Changer de résultat</button>';
    var ch = $('rp-choix'); if(ch) ch.style.display = 'none';
    $('rp-retour').onclick = function(){ s.innerHTML = ''; ovEtape = 'choix'; var c2 = $('rp-choix'); if(c2) c2.style.display = ''; };
    $('rp-valider').onclick = function(){ valider(res); };
  }
  function valider(res){
    var id = ovId, r = data[id]; if(!r) return;
    var ex = { res: res, note: val('rp-rnote'), comp: completions() };
    if(res === 'refus'){ ex.raison = val('rp-raison'); if(!ex.raison){ toast('⚠️ Choisis la raison.'); return; } }
    if(res === 'plus_tard'){ ex.date = val('rp-rdate'); if(!ex.date || ex.date < auj()){ toast('⚠️ Choisis une date à partir d’aujourd’hui.'); return; } }
    if(res === 'envoie'){
      ex.col = val('rp-col'); if(!ex.col){ toast('⚠️ Aucune collecte disponible : crée-la d’abord.'); return; }
      ouvrirFormClient(id, ex); return;
    }
    terminer(id, ex);
  }
  function terminer(id, ex, apres){
    var m = moi(), ok = false;
    ref(id).transaction(function(cur){
      if(!cur) return cur;
      if(!(cur.statut === 'en_appel' && cur.appel && (cur.appel.parId === m.id || estDir()))) return undefined;
      var c = ex.comp || {}; ['prenom', 'nom', 'envoi', 'prixPropose'].forEach(function(k){ if(c[k] != null && c[k] !== '' && c[k] !== cur[k]){ cur[k] = c[k]; } });
      cur.appel = null; cur.dernierAppel = Date.now(); cur.dernierPar = m.nom;
      if(ex.res === 'plus_tard'){ cur.statut = 'a_rappeler'; cur.rappelAvant = ex.date; }
      else if(ex.res === 'pas_reponse'){ cur.statut = 'a_rappeler'; cur.tentatives = (cur.tentatives || 0) + 1; }
      else if(ex.res === 'refus'){ cur.statut = 'clos'; cur.resultat = 'refus'; cur.raison = ex.raison; cur.clos = Date.now(); }
      else if(ex.res === 'envoie'){ cur.statut = 'clos'; cur.resultat = 'envoie'; cur.clos = Date.now(); cur.cliCol = ex.col || ''; cur.cliId = ex.cliId || ''; }
      trace(cur, { q: m.nom, qId: m.id, type: 'resultat', r: ex.res, note: (ex.note || '') + (ex.raison ? (ex.note ? ' ' : '') + '(' + (RAISONS[ex.raison] || ex.raison) + ')' : '') });
      ok = true; return cur;
    }).then(function(res){
      if(res && res.committed && ok){ data[id] = res.snapshot.val(); fermer(); suspendu = false; window._rappelFormId = ''; window._rappelApresClient = null;
        toast(ex.res === 'envoie' ? '✅ Client inscrit dans la collecte et fiche fermée' : '✅ Résultat enregistré'); rendre(); majSous(); if(apres) apres(); }
      else { toast('⚠️ Cette fiche n’est plus à toi (libérée ou déjà traitée).'); fermer(); rendre(); }
    }).catch(function(e){ toast('❌ Échec : ' + ((e && e.message) || 'refusé')); });
  }

  /* ---------- « Il envoie » : la fiche client de la collecte, pré-remplie ---------- */
  function ouvrirFormClient(id, ex){
    var r = data[id];
    var c = ex.comp || {};
    var prenom = c.prenom || r.prenom || '', nom = c.nom || r.nom || '';
    suspendu = true; window._rappelFormId = id;
    window._rappelApresClient = function(colId, cliId){ ex.col = colId; ex.cliId = cliId; terminer(id, ex); };
    fermer(); ovId = id;
    try{
      window.currentCollecteId = ex.col; ouvrirAjoutClient();
      var set = function(k, v){ var e = $(k); if(e && v != null && v !== '') e.value = v; };
      set('f-prenom', prenom); set('f-nom', nom); set('f-tel', r.tel); set('f-colis', c.envoi || r.envoi); set('f-prix', c.prixPropose || r.prixPropose);
      set('f-infos', r.note ? 'Rappel : ' + r.note : '');
      toast('📝 Complète la fiche (adresse, code postal…) puis valide.');
    }catch(e){ console.error('rappels : fiche client', e); suspendu = false; toast('❌ Impossible d’ouvrir la fiche client.'); }
  }

  /* ---------- on ne peut pas partir sans laisser sa trace ---------- */
  function surveiller(){
    try{
      if(!pret() || ov) return;
      var a = document.querySelector('.screen.active'); if(!a || a.id === 's-login' || document.hidden) return;
      var mien = monAppel(); if(!mien) { suspendu = false; return; }
      if(suspendu && a.id === 's-add') return;                // il remplit la fiche client
      suspendu = false; ouvrirAppel(mien.id);
    }catch(e){ console.error('rappels : surveillance', e); }
  }

  /* ---------- clics ---------- */
  document.addEventListener('click', function(e){
    var t = e.target.closest ? e.target.closest('[data-rp-suppr],[data-rp-prendre],[data-rp-appel],[data-rp-liberer],[data-rp-onglet],[data-rp-res],#rp-nouveau,.rp-carte') : null; if(!t) return;
    if(t.hasAttribute('data-rp-suppr')){ e.stopPropagation(); supprimer(t.getAttribute('data-rp-suppr')); return; }
    if(t.id === 'rp-nouveau'){ ouvrirInscription(); return; }
    if(t.hasAttribute('data-rp-onglet')){ onglet = t.getAttribute('data-rp-onglet'); rendre(); return; }
    if(t.hasAttribute('data-rp-prendre')){ prendre(t.getAttribute('data-rp-prendre')); return; }
    if(t.hasAttribute('data-rp-appel')){ ouvrirAppel(t.getAttribute('data-rp-appel')); return; }
    if(t.hasAttribute('data-rp-liberer')){ liberer(t.getAttribute('data-rp-liberer')); return; }
    if(t.hasAttribute('data-rp-res')){ choisirResultat(t.getAttribute('data-rp-res')); return; }
    if(t.classList.contains('rp-carte')){ var id = t.getAttribute('data-rp'), r = data[id]; if(r) ouvrirDetail(r); }
  });
  window._rappelOuvrir = function(id){ window.depOuvrirEspaceRappels(); var r = data[id]; if(r) ouvrirDetail(r); else toast('⚠️ Cette fiche n’existe plus.'); };
  function ouvrirDetail(r){
    fenetre('<h2>' + esc(nomAff(r)) + '</h2><div class="rp-tel">📞 ' + esc(r.tel || '') + '</div><div class="rp-resume">' + (r.motif ? '<div>❓ ' + esc(MOTIFS[r.motif] || r.motif) + '</div>' : '') + (r.envoi ? '<div>📦 ' + esc(r.envoi) + '</div>' : '')
      + ((r.prixPropose || r.prixVoulu) ? '<div>💶 ' + (r.prixPropose ? 'proposé ' + esc(r.prixPropose) + ' €' : '') + (r.prixPropose && r.prixVoulu ? ' · ' : '') + (r.prixVoulu ? 'il voulait ' + esc(r.prixVoulu) + ' €' : '') + '</div>' : '')
      + (r.note ? '<div>📝 ' + esc(r.note) + '</div>' : '') + '</div>' + histoHtml(r)
      + (typeof window.dcPartager === 'function' ? '<button type="button" class="dc-env-b large" id="rp-partage">💬 Envoyer à…</button>' : '')
      + '<button type="button" class="rp-btn g" id="rp-ferme">Fermer</button>', false);
    $('rp-ferme').onclick = fermer;
    // 10/12/2026 : « Envoyer à… » (discussion.js) — la carte reçue rouvre cette fiche.
    if($('rp-partage')) $('rp-partage').onclick = function(){ fermer(); window.dcPartager({ k: 'rappel', id: r.id, ico: '📞', titre: 'À rappeler · ' + nomAff(r), sous: (r.tel || '') + (r.motif ? ' · ' + (MOTIFS[r.motif] || r.motif) : '') }); };
  }

  /* ---------- style ---------- */
  var st = document.createElement('style');
  st.textContent = '.rp-ov{position:fixed;inset:0;z-index:100001;background:rgba(10,20,15,.55);display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto}'
    + '.rp-pop{background:var(--white,#fff);color:var(--text,#14211b);border-radius:20px;padding:18px;width:100%;max-width:420px;max-height:94vh;overflow:auto;box-shadow:0 12px 40px rgba(0,0,0,.35)}'
    + '.rp-pop h2{font-size:18px;margin:0 0 6px;font-weight:800}.rp-aide{font-size:12.5px;color:var(--text2,#55675E);margin:6px 0}.rp-alerte{background:#fff3e0;color:#b45a00;border-radius:10px;padding:8px 10px;margin:8px 0;font-weight:700;font-size:13px}'
    + '.rp-lb{display:block;font-weight:800;font-size:11px;letter-spacing:.05em;text-transform:uppercase;color:var(--text2,#55675E);margin:12px 0 4px}'
    + '.rp-in{width:100%;box-sizing:border-box;padding:11px;border-radius:12px;border:1.5px solid var(--border,#ddd);font:600 15px var(--font,inherit);background:var(--white,#fff);color:inherit}'
    + '.rp-btn{display:block;width:100%;box-sizing:border-box;text-align:center;margin-top:10px;padding:12px;border:0;border-radius:13px;background:#0E9F5B;color:#fff;font:800 14.5px var(--font,inherit);cursor:pointer;text-decoration:none}'
    + '.rp-btn.g{background:transparent;color:inherit;border:1.5px solid var(--border,#ccc)}.rp-btn[disabled]{opacity:.55}.rp-ligne{display:flex;gap:8px}.rp-ligne .rp-btn{margin-top:6px}'
    + '.rp-tel{font-weight:700;color:var(--text2,#55675E)}.rp-tel.gros{font-size:22px;color:inherit;margin:2px 0 6px}'
    + '.rp-resume{background:rgba(14,159,91,.1);border-radius:12px;padding:9px 12px;margin:8px 0;line-height:1.5;font-size:13.5px}'
    + '.rp-bloque{background:#fff3e0;color:#b45a00;border-radius:10px;padding:8px 10px;margin:14px 0 8px;font-size:12.5px;font-weight:700}'
    + '.rp-res{display:block;width:100%;box-sizing:border-box;margin-top:8px;padding:13px;border-radius:13px;border:1.5px solid var(--border,#ccc);background:var(--white,#fff);color:inherit;font:800 14.5px var(--font,inherit);cursor:pointer;text-align:left}.rp-res.v{background:#e3f4ec;border-color:#0E9F5B;color:#0a7a45}.rp-res.r{color:#c0392b}'
    + '.rp-h{font-size:12.5px;margin:5px 0;padding-left:8px;border-left:3px solid var(--border,#ddd)}.rp-hn{color:var(--text2,#55675E);margin-top:1px}'
    + '#rp-page .rp-nouveau{display:block;width:100%;padding:14px;border-radius:14px;border:0;background:#C0392B;color:#fff;font:800 15px var(--font,inherit);cursor:pointer;margin-bottom:10px}'
    + '#rp-page .rp-dep{font-size:13px;color:var(--text2,#55675E);margin:2px 2px 10px}#rp-page .rp-vide{text-align:center;color:var(--text2,#55675E);margin-top:40px}'
    + '#rp-page .rp-seg{display:flex;background:rgba(0,0,0,.06);border-radius:14px;padding:3px;margin:0 0 10px}#rp-page .rp-seg button{flex:1;border:0;background:transparent;padding:9px 0;border-radius:11px;font:800 13.5px var(--font,inherit);color:inherit;cursor:pointer}#rp-page .rp-seg button.on{background:#0E9F5B;color:#fff}'
    + '#rp-page .rp-carte{background:var(--white,#fff);border:1.5px solid var(--border,rgba(0,0,0,.12));border-radius:16px;padding:12px 14px;margin:0 0 10px;cursor:pointer}#rp-page .rp-carte.urg{border-color:#C0392B}'
    + '#rp-page .rp-l1{display:flex;justify-content:space-between;gap:8px;font-size:16px}#rp-page .rp-l2{font-size:13px;margin-top:5px}#rp-page .rp-l3{font-size:11.5px;color:var(--text2,#55675E);margin-top:6px}'
    + '.rp-chip{display:inline-block;font-size:11px;font-weight:800;background:rgba(37,99,201,.12);color:#2563c9;border-radius:6px;padding:2px 7px}.rp-chip.o{background:#fff3e0;color:#b45a00}'
    + '#rp-page .rp-lock{background:#e8f0fd;color:#1a4fa0;border-radius:10px;padding:8px 10px;margin-top:8px;font-size:12.5px}#rp-page .rp-lock.pb{background:#fff3e0;color:#b45a00;font-weight:700}#rp-page .rp-fin{margin-top:8px;font-weight:800;font-size:13px}';
  document.head.appendChild(st);

  window.rappels = { liste: liste, _test: { data: function(){ return data; }, prendre: prendre, terminer: terminer, supprimer: supprimer, enregistrer: enregistrer, ouvrirAppel: ouvrirAppel } };
})();
