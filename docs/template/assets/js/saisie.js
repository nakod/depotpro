/* DépôtPro — pages de référence : briques communes aux écrans de saisie plein écran
   (nouvelle vente, nouvel achat, et plus tard inventaire, casse). Nécessite depotpro.js. */
(function () {
  'use strict';
  var DP = window.DP, ico = DP.ico, esc = DP.esc, $ = DP.$;

  function cats() {
    var c = ['Tous'];
    DP.PRODUITS.forEach(function (p) { if (c.indexOf(p.cat) < 0) c.push(p.cat); });
    return c;
  }

  /* Catégories proposées à la création d'un produit : celles des produits + celles créées dans la session. */
  var EXTRA = [];
  function catsDispo() {
    var c = cats().slice(1);
    EXTRA.forEach(function (x) { if (c.indexOf(x) < 0) c.push(x); });
    return c;
  }
  function addCat(nom) {
    if (catsDispo().some(function (x) { return norm(x) === norm(nom); })) return false;
    EXTRA.push(nom); return true;
  }

  function chips(cur) {
    return cats().map(function (c) {
      return '<button type="button" class="chip' + (c === cur ? ' on' : '') + '" data-cat="' + esc(c) + '" aria-pressed="' + (c === cur) + '">' + esc(c) + '</button>';
    }).join('');
  }

  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  /* Tuiles produits. o : { q, cat, cart, price(p), sub(p), extra } */
  function tiles(o) {
    var q = norm(o.q || '');
    var list = DP.PRODUITS.filter(function (p) {
      return (o.cat === 'Tous' || p.cat === o.cat) && (!q || norm(p.nom + ' ' + p.fmt + ' ' + p.ab).indexOf(q) >= 0);
    });
    var html = list.map(function (p) {
      var n = o.cart[p.id] || 0;
      return '<button type="button" class="tile' + (n ? ' in' : '') + '" data-add="' + p.id + '" aria-label="Ajouter ' + esc(p.nom + ' ' + p.fmt) + (n ? ', ' + n + ' déjà ajoutés' : '') + '">' +
        (n ? '<span class="q">' + n + '</span>' : '') +
        '<span class="dot" style="background:' + p.c[0] + ';color:' + p.c[1] + '">' + p.ab + '</span>' +
        '<b>' + esc(p.nom) + '</b><span>' + esc(p.fmt) + '</span>' + (o.sub ? o.sub(p) : '') +
        '<strong>' + (o.price ? o.price(p) : '') + '</strong></button>';
    }).join('');
    if (!list.length) html = '<div class="empty" style="grid-column:1/-1">Aucun produit ne correspond à « ' + esc(o.q) + ' ».</div>';
    return html + (o.extra || '');
  }

  /* Ligne de catégories : une seule ligne qui défile, « Tous » reste fixé à gauche, un dégradé
     signale la suite, et un bouton « Catégories » ouvre la liste complète quand tout ne tient pas
     (cas courant sur téléphone). Seules les catégories qui ont des produits sur le site apparaissent.
     chipsBox(cur) → HTML ; chipsSync(cur) après chaque affichage (garde la catégorie choisie visible). */
  function chipsBox(cur) {
    return '<div class="chips-box" id="chips-box"><div class="chips" id="chips">' + chips(cur) + '</div>' +
      '<button type="button" class="chip chip-all" id="chips-all" hidden aria-label="Voir toutes les catégories">' + ico('menu') + '<span>Catégories</span></button></div>';
  }
  function chipsSync(cur) {
    var box = document.getElementById('chips-box'), row = document.getElementById('chips');
    if (!box || !row) return;
    DP.$$('[data-cat]', row).forEach(function (b) {
      var on = b.getAttribute('data-cat') === cur;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
      if (on && cur !== 'Tous') {
        // amène la pastille choisie dans la partie visible, sans faire défiler la page
        var l = b.offsetLeft - row.offsetLeft, w = b.offsetWidth, first = row.firstElementChild.offsetWidth + 8;
        if (l < row.scrollLeft + first) row.scrollLeft = l - first;
        else if (l + w > row.scrollLeft + row.clientWidth) row.scrollLeft = l + w - row.clientWidth + 48;
      }
    });
    edges();
    DP.$('#chips-all', box).hidden = row.scrollWidth <= row.clientWidth + 2;
    if (!row._dp) {
      row._dp = true;
      row.addEventListener('scroll', edges, { passive: true });
      // Souris : la molette fait défiler la ligne de côté (sur téléphone, on la fait glisser au doigt)
      row.addEventListener('wheel', function (e) {
        if (row.scrollWidth <= row.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
        e.preventDefault(); row.scrollLeft += e.deltaY;
      }, { passive: false });
      window.addEventListener('resize', function () { chipsSync(DP.$('.chip.on', row) ? DP.$('.chip.on', row).getAttribute('data-cat') : 'Tous'); });
      DP.$('#chips-all', box).addEventListener('click', function () { allCats(row); });
    }
    function edges() { box.classList.toggle('more', row.scrollLeft + row.clientWidth < row.scrollWidth - 2); }
  }
  // Liste complète dans un panneau, avec le nombre de produits ; un choix équivaut à toucher la pastille
  function allCats(row) {
    var cur = DP.$('.chip.on', row), c = cur ? cur.getAttribute('data-cat') : 'Tous';
    var d = DP.openDrawer('Catégories', '<div class="plist">' + cats().map(function (k) {
      var n = DP.PRODUITS.filter(function (p) { return k === 'Tous' || p.cat === k; }).length;
      return '<button type="button" class="pitem' + (k === c ? ' on' : '') + '" data-allcat="' + esc(k) + '"><span><b>' + esc(k === 'Tous' ? 'Tous les produits' : k) + '</b></span>' +
        '<span class="r">' + n + ' produit' + (n > 1 ? 's' : '') + '</span></button>';
    }).join('') + '</div>');
    d.addEventListener('click', function (e) {
      var b = e.target.closest('[data-allcat]');
      if (!b) return;
      var k = b.getAttribute('data-allcat'); DP.closeDrawer();
      DP.$$('[data-cat]', row).filter(function (x) { return x.getAttribute('data-cat') === k; })[0].click();
    });
  }

  /* Contrôle de quantité − [n] + */
  function qty(id, n, label) {
    return '<span class="qty"><button type="button" data-dec="' + id + '" aria-label="Retirer un ' + esc(label) + '">' + ico('minus') + '</button>' +
      '<input type="number" inputmode="numeric" min="0" value="' + n + '" data-set="' + id + '" aria-label="Quantité ' + esc(label) + '">' +
      '<button type="button" data-inc="' + id + '" aria-label="Ajouter un ' + esc(label) + '">' + ico('plus') + '</button></span>';
  }

  /* Étapes : steps([['Produits'], ['Paiement'], ['Terminé']], 2) */
  function steps(list, cur) {
    return '<ol class="steps" aria-label="Étapes">' + list.map(function (s, i) {
      var k = i + 1, cls = k === cur ? 'on' : (k < cur ? 'ok' : '');
      return '<li class="' + cls + '"' + (k === cur ? ' aria-current="step"' : '') + '><b>' + (k < cur ? '✓' : k) + '</b><span>' + s + '</span></li>';
    }).join('') + '</ol>';
  }


  /* Liste à choisir dans un panneau (clients, fournisseurs).
     o : { title, items, cur, line(it) → {t, s, r}, newLabel, onPick(it), onNew() } */
  function pick(o) {
    function render(q) {
      var nq = norm(q || '');
      var list = o.items.filter(function (it) { var l = o.line(it); return !nq || norm(l.t + ' ' + (l.s || '')).indexOf(nq) >= 0; });
      return list.map(function (it) {
        var l = o.line(it);
        return '<button type="button" class="pitem' + (o.cur === it ? ' on' : '') + '" data-pick="' + o.items.indexOf(it) + '">' +
          '<span class="ini">' + esc(l.t.replace(/^(Client |Maquis |Bar |Hôtel |Buvette |Supérette )/, '').slice(0, 2).toUpperCase()) + '</span>' +
          '<span><b>' + esc(l.t) + '</b><span>' + esc(l.s || '') + '</span></span>' + (l.r ? '<span class="r">' + l.r + '</span>' : '') + '</button>';
      }).join('') || '<p class="nores">Aucun résultat.</p>';
    }
    var d = DP.openDrawer(o.title,
      '<div class="search" style="max-width:none">' + ico('search') + '<label class="sr" for="pk-q">Rechercher</label><input class="input" id="pk-q" placeholder="Nom ou téléphone"></div>' +
      (o.newLabel ? '<button type="button" class="btn" id="pk-new">' + ico('plus') + esc(o.newLabel) + '</button>' : '') +
      '<div class="plist" id="pk-list">' + render('') + '</div>');
    var input = DP.$('#pk-q', d), listEl = DP.$('#pk-list', d);
    input.focus();
    input.addEventListener('input', function () { listEl.innerHTML = render(input.value); });
    listEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pick]');
      if (b) { DP.closeDrawer(); o.onPick(o.items[+b.getAttribute('data-pick')]); }
    });
    var nb = DP.$('#pk-new', d);
    if (nb) nb.addEventListener('click', function () { o.onNew(input.value); });
  }

  /* Champ de recherche avec liste sous le champ (à la manière de Select2).
     o : { id, label, placeholder, hint, newLabel, min (3), items, skip(it), line(it) → {t, s, tel},
           onPick(it), onNew(texteSaisi), noNew }
     Sans newLabel (profil qui ne peut pas créer), ni bouton (+) ni « Ajouter » : noNew s'affiche à la place. */
  /*
     comboHtml(o) donne le HTML ; comboInit(o) branche les événements après l'insertion. */
  function comboHtml(o) {
    return '<div class="combo" id="' + o.id + '">' +
      '<div class="combo-row"><div class="search" style="max-width:none">' + ico('search') +
      '<label class="sr" for="' + o.id + '-q">' + esc(o.label) + '</label>' +
      '<input class="input" id="' + o.id + '-q" role="combobox" aria-expanded="false" aria-controls="' + o.id + '-lb" aria-autocomplete="list" autocomplete="off" placeholder="' + esc(o.placeholder) + '"></div>' +
      (o.newLabel ? '<button type="button" class="btn combo-add" id="' + o.id + '-new" aria-label="' + esc(o.newLabel) + '" title="' + esc(o.newLabel) + '">' + ico('plus') + '</button>' : '') + '</div>' +
      '<div class="combo-lb" id="' + o.id + '-lb" role="listbox" aria-label="' + esc(o.label) + '" hidden></div>' +
      (o.hint ? '<span class="hint">' + o.hint + '</span>' : '') + '</div>';
  }

  // Met en gras la partie trouvée (comparaison sans accents ni majuscules)
  function mark(text, q) {
    var i = norm(text).indexOf(norm(q));
    if (!q || i < 0) return esc(text);
    return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
  }

  function comboInit(o) {
    var min = o.min || 3, root = document.getElementById(o.id);
    if (!root) return;
    var inp = DP.$('#' + o.id + '-q', root), lb = DP.$('#' + o.id + '-lb', root), res = [], active = -1;

    function open() { lb.hidden = false; inp.setAttribute('aria-expanded', 'true'); }
    function close() { lb.hidden = true; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); active = -1; }
    function setActive(i) {
      active = i;
      DP.$$('.combo-opt', lb).forEach(function (el, k) { el.classList.toggle('on', k === i); el.setAttribute('aria-selected', String(k === i)); });
      if (i >= 0) { inp.setAttribute('aria-activedescendant', o.id + '-o' + i); var el = document.getElementById(o.id + '-o' + i); if (el) el.scrollIntoView({ block: 'nearest' }); }
    }
    function search() {
      var q = inp.value.trim();
      if (!q && o.all) { q = ''; }
      else if (q.length < min) {
        if (!q) { close(); return; }
        lb.innerHTML = '<div class="combo-msg">Saisissez au moins ' + min + ' caractères…</div>'; res = []; open(); return;
      }
      var nq = norm(q), dq = q.replace(/\D/g, '');
      res = o.items.filter(function (it) {
        if (!q) return true;
        if (o.skip && o.skip(it)) return false;
        var l = o.line(it);
        return norm(l.t).indexOf(nq) >= 0 || (dq.length >= 3 && String(l.tel || '').replace(/\D/g, '').indexOf(dq) >= 0);
      }).slice(0, o.all ? 12 : 8);
      lb.innerHTML = res.map(function (it, i) {
        var l = o.line(it);
        return '<div class="combo-opt" role="option" id="' + o.id + '-o' + i + '" data-i="' + i + '" aria-selected="false">' +
          '<span class="ini">' + esc(l.t.slice(0, 2).toUpperCase()) + '</span>' +
          '<span><b>' + mark(l.t, q) + '</b><span>' + esc(l.s || '') + '</span></span></div>';
      }).join('') +
        (res.length ? '' : '<div class="combo-msg">Aucun résultat pour « ' + esc(q) + ' ».' + (o.newLabel ? '' : ' ' + (o.noNew || '')) + '</div>' +
          (o.newLabel ? '<button type="button" class="combo-new" data-combo-new>' + ico('plus') + esc(o.newLabel) + ' « ' + esc(q) + ' »</button>' : ''));
      open(); setActive(res.length ? 0 : -1);
    }
    function choose(i) { var it = res[i]; if (!it) return; close(); inp.value = ''; o.onPick(it); }

    inp.addEventListener('input', search);
    inp.addEventListener('focus', function () { if (inp.value.trim() || o.all) search(); });
    inp.addEventListener('click', function () { if (o.all && lb.hidden) search(); });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' && res.length) { e.preventDefault(); if (lb.hidden) search(); setActive((active + 1) % res.length); }
      else if (e.key === 'ArrowUp' && res.length) { e.preventDefault(); setActive((active - 1 + res.length) % res.length); }
      else if (e.key === 'Enter') { e.preventDefault(); if (active >= 0) choose(active); else if (o.newLabel && inp.value.trim().length >= min) o.onNew(inp.value.trim()); }
      else if (e.key === 'Escape') { e.stopPropagation(); close(); }
    });
    // mousedown : choisir avant que le champ perde le focus
    lb.addEventListener('mousedown', function (e) {
      var opt = e.target.closest('[data-i]'), nw = e.target.closest('[data-combo-new]');
      if (opt) { e.preventDefault(); choose(+opt.getAttribute('data-i')); }
      else if (nw) { e.preventDefault(); var q = inp.value.trim(); close(); o.onNew(q); }
    });
    lb.addEventListener('mousemove', function (e) { var opt = e.target.closest('[data-i]'); if (opt && +opt.getAttribute('data-i') !== active) setActive(+opt.getAttribute('data-i')); });
    inp.addEventListener('blur', function () { setTimeout(close, 150); });
    var nb = DP.$('#' + o.id + '-new', root);
    if (nb) nb.addEventListener('click', function () { close(); o.onNew(inp.value.trim()); });
  }

  /* Nouveau produit (points 10 et 18) : un panneau avec les champs, rien de plus.
     Catégorie existante ou nouvelle. Le serveur vérifie les doublons et rattache le produit
     à la liste commune s'il y existe déjà. newProduct(texteCherché, onCreated(produit)) */
  function newProduct(prefill, onCreated, saved) {
    var s = saved || { nom: prefill || '', fmt: '', cat: '', pa: '', pv: '', cons: true };
    var d = DP.openDrawer('Nouveau produit',
      '<div class="field"><label for="np-nom">Nom *</label><input class="input" id="np-nom" value="' + esc(s.nom) + '" placeholder="Ex. Flag"></div>' +
      '<div class="field"><label for="np-fmt">Format *</label><input class="input" id="np-fmt" value="' + esc(s.fmt) + '" placeholder="Ex. 65 cl · casier 12"></div>' +
      '<div class="field"><span class="lbl">Catégorie *</span><div id="np-catbox"></div></div>' +
      '<div class="grid2"><div class="field"><label for="np-pa">Prix d\'achat *</label><input class="input" id="np-pa" inputmode="numeric" value="' + esc(s.pa) + '" placeholder="FCFA"></div>' +
      '<div class="field"><label for="np-pv">Prix de vente *</label><input class="input" id="np-pv" inputmode="numeric" value="' + esc(s.pv) + '" placeholder="FCFA"></div></div>' +
      '<label class="chk"><input type="checkbox" id="np-cons"' + (s.cons ? ' checked' : '') + '><span>Casier consigné</span></label>' +
      '<div id="np-err"></div>',
      '<button type="button" class="btn" data-close>Annuler</button><button type="button" class="btn pri" id="np-ok">' + ico('check') + 'Créer et ajouter</button>');

    function snapshot() {
      s.nom = $('#np-nom', d).value; s.fmt = $('#np-fmt', d).value; s.pa = $('#np-pa', d).value; s.pv = $('#np-pv', d).value; s.cons = $('#np-cons', d).checked;
    }
    /* Catégorie : recherche avec liste (comme le fournisseur d'un achat). Rien de trouvé : « Ajouter une catégorie »
       ouvre le panneau de la catégorie ; en annulant, on revient ici avec tout ce qui était saisi. */
    function catBox() {
      var box = $('#np-catbox', d);
      if (s.cat) {
        box.innerHTML = '<div class="picker"><div class="chosen"><span class="ini">' + esc(s.cat.slice(0, 2).toUpperCase()) + '</span><span><b>' + esc(s.cat) + '</b></span></div>' +
          '<button type="button" class="btn" id="np-cat-reset">' + ico('x') + '<span>Changer</span></button></div>';
        $('#np-cat-reset', d).addEventListener('click', function () { s.cat = ''; catBox(); var q = $('#np-cat-q', d); if (q) q.focus(); });
        return;
      }
      var cfg = {
        id: 'np-cat', label: 'Catégorie', min: 1, all: true, items: catsDispo(), newLabel: 'Ajouter une catégorie',
        placeholder: 'Rechercher une catégorie',
        line: function (c) { var n = DP.PRODUITS.filter(function (p) { return p.cat === c; }).length; return { t: c, s: n + ' produit(s)' }; },
        onPick: function (c) { s.cat = c; catBox(); },
        onNew: function (q) { snapshot(); newCategory(q, function (created) { if (created) s.cat = created; newProduct(prefill, onCreated, s); }); }
      };
      box.innerHTML = comboHtml(cfg);
      comboInit(cfg);
    }
    catBox();
    d.addEventListener('input', function () { $('#np-err', d).innerHTML = ''; });
    setTimeout(function () { (s.cat || s.fmt ? $('#np-pa', d) : s.nom ? $('#np-fmt', d) : $('#np-nom', d)).focus(); }, 50);
    $('#np-ok', d).addEventListener('click', function () {
      snapshot();
      var nom = s.nom.trim(), fmt = s.fmt.trim(), c = s.cat;
      var pa = parseInt(s.pa.replace(/\D/g, ''), 10) || 0, pv = parseInt(s.pv.replace(/\D/g, ''), 10) || 0;
      var err = !nom ? 'Le nom est obligatoire.' : !fmt ? 'Le format est obligatoire.' : !c ? 'Choisissez la catégorie, ou ajoutez-la.' : !pa || !pv ? 'Les deux prix sont obligatoires.' : '';
      var dup = DP.PRODUITS.filter(function (p) { return DP.S.norm(p.nom + p.fmt).replace(/\W/g, '') === DP.S.norm(nom + fmt).replace(/\W/g, ''); })[0];
      if (!err && dup) err = 'Ce produit est déjà dans le catalogue : ' + dup.nom + ' ' + dup.fmt + '.';
      if (err) { $('#np-err', d).innerHTML = '<div class="banner err">' + ico('alert') + '<span>' + esc(err) + '</span></div>'; return; }
      var p = { id: 'n' + Date.now(), nom: nom, fmt: fmt, cat: c, achat: pa, prix: pv, stock: 0, seuil: 20, consigne: s.cons, c: ['#E3F3EC', '#0F7B5F'], ab: nom.slice(0, 2).toUpperCase() };
      DP.PRODUITS.push(p); DP.closeDrawer(true);
      if (onCreated) onCreated(p);
    });
  }

  /* Nouvelle catégorie : panneau par-dessus la création d'un produit. done(nom) à la création, done(null) si on annule
     (bouton Annuler, croix, fond ou Échap) : l'appelant rouvre alors le panneau d'avant. */
  function newCategory(prefill, done) {
    var d = DP.openDrawer('Nouvelle catégorie',
      '<div class="field"><label for="nc-nom">Nom de la catégorie *</label><input class="input" id="nc-nom" value="' + esc(prefill || '') + '" placeholder="Ex. Boissons chaudes"></div><div id="nc-err"></div>',
      '<button type="button" class="btn" data-close>Annuler</button><button type="button" class="btn pri" id="nc-ok">' + ico('check') + 'Créer</button>',
      function () { done(null); });
    var inp = $('#nc-nom', d);
    setTimeout(function () { inp.focus(); inp.select(); }, 50);
    function ok() {
      var nom = inp.value.trim();
      var err = nom.length < 2 ? 'Le nom est obligatoire.' : !DP.S.addCat(nom) ? 'Cette catégorie existe déjà.' : '';
      if (err) { $('#nc-err', d).innerHTML = '<div class="banner err">' + ico('alert') + '<span>' + esc(err) + '</span></div>'; return; }
      DP.closeDrawer(true); done(nom);
    }
    $('#nc-ok', d).addEventListener('click', ok);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); ok(); } });
  }

  /* Brouillon gardé sur l'appareil (hors ligne) */
  /* Paniers mis en attente (vente) : plusieurs paniers gardés sur l'appareil pendant qu'on sert un autre client.
     Un journal garde la trace des mises en attente, reprises et suppressions sans vente (rapport du gérant). */
  var ATT = 'dp-tpl-vente-attente', JRN = 'dp-tpl-vente-journal', ATT_MAX = 5;
  function read(k, def) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? def : v; } catch (e) { return def; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* rien */ } }
  function attente() { return read(ATT, []); }
  function setAttente(a) { write(ATT, a); }
  function journal() {
    var j = read(JRN, null);
    if (j) return j;
    function at(h, m) { var d = new Date(); d.setHours(h, m, 0, 0); return d.toISOString(); }
    return [
      { at: at(10, 41), type: 'attente', by: 'Arnaud K.', label: 'Client 1', n: 4, total: 31200 },
      { at: at(9, 14), type: 'supprime', by: 'Sandra H.', label: 'Client 2', n: 3, total: 22400, why: 'Panier supprimé sans vente' },
      { at: at(8, 33), type: 'reprise', by: 'Arnaud K.', label: 'Maquis La Paillote', n: 6, total: 44200 }
    ];
  }
  function logAttente(e) { e.at = new Date().toISOString(); var j = journal(); j.unshift(e); write(JRN, j.slice(0, 50)); }

  function saveDraft(key, data) {
    try { localStorage.setItem(key, JSON.stringify(data)); } catch (e) { /* stockage indisponible */ }
    var s = DP.$('#saved');
    if (s) s.innerHTML = ico('save') + 'Enregistré sur l\'appareil à ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }
  function loadDraft(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
  function dropDraft(key) { try { localStorage.removeItem(key); } catch (e) { /* rien */ } }

  function now() { return new Date().toLocaleDateString('fr-FR') + ' ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }

  DP.S = { cats: cats, chips: chips, chipsBox: chipsBox, chipsSync: chipsSync, tiles: tiles, qty: qty, steps: steps, pick: pick, norm: norm,
    attente: attente, setAttente: setAttente, journal: journal, logAttente: logAttente, ATT_MAX: ATT_MAX, comboHtml: comboHtml, comboInit: comboInit, newProduct: newProduct, newCategory: newCategory, catsDispo: catsDispo, addCat: addCat,
    saveDraft: saveDraft, loadDraft: loadDraft, dropDraft: dropDraft, now: now };
})();
