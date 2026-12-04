/* DépôtPro — maquette de démonstration (données fictives) */
(function () {
  'use strict';
  try { if (localStorage.getItem('dp-nav-mini') === '1') document.documentElement.classList.add('nav-mini'); } catch (e) {}

  /* ---------- Icônes ---------- */
  var I = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.5 12h11l2-8H6.2"/>',
    box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
    crate: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 11h18M8 6v13M16 6v13"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 010 7M18.5 14.8c1.6.8 2.6 2.5 3 5.2"/>',
    truck: '<path d="M2 6h12v10H2zM14 10h4l3 3v3h-7"/><circle cx="6" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>',
    wallet: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 14.5h2"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17.5v.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    scale: '<path d="M12 3v18M5 7h14M5 7l-3 7a3 3 0 006 0zM19 7l-3 7a3 3 0 006 0z"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    check: '<path d="M4 12l5 5L20 6"/>',
    print: '<path d="M6 9V3h12v6M6 18H4v-7h16v7h-2"/><rect x="6" y="14" width="12" height="7"/>',
    send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
    phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',
    back: '<path d="M10 4L3 12l7 8M3 12h18"/>',
    download: '<path d="M12 3v12M6 10l6 6 6-6M4 21h16"/>',
    collapse: '<path d="M11 17l-5-5 5-5M18 17l-5-5 5-5"/>'
  };
  function ico(n, extra) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || '') + '>' + I[n] + '</svg>';
  }
  window.ico = ico;

  /* ---------- Données de démonstration ---------- */
  var CONSIGNE_CASIER = 3600; // consigne d'un casier (bouteilles + caisse), paramétrable

  var PRODUITS = [
    { id: 'bnn65', nom: 'La Béninoise', fmt: '65 cl · casier 12', cat: 'Bière', pleins: 38, vides: 142, seuil: 100, prix: 6600, achat: 5900, consigne: true, c: ['#FDECEA', '#B42318'], ab: 'LB' },
    { id: 'bft65', nom: 'Beaufort', fmt: '65 cl · casier 12', cat: 'Bière', pleins: 412, vides: 96, seuil: 120, prix: 7800, achat: 7000, consigne: true, c: ['#E7F0FA', '#1D5FA8'], ab: 'BF' },
    { id: 'cst65', nom: 'Castel', fmt: '65 cl · casier 12', cat: 'Bière', pleins: 265, vides: 88, seuil: 100, prix: 7200, achat: 6450, consigne: true, c: ['#FBF0DF', '#9A5800'], ab: 'CS' },
    { id: 'gns33', nom: 'Guinness', fmt: '33 cl · casier 24', cat: 'Bière', pleins: 184, vides: 61, seuil: 60, prix: 14400, achat: 13000, consigne: true, c: ['#EDEAE6', '#3B2F24'], ab: 'GU' },
    { id: 'mlt33', nom: 'Malta Guinness', fmt: '33 cl · casier 24', cat: 'Sans alcool', pleins: 96, vides: 40, seuil: 50, prix: 9600, achat: 8600, consigne: true, c: ['#F1EAF7', '#6B3FA0'], ab: 'MG' },
    { id: 'coc30', nom: 'Coca-Cola', fmt: '30 cl · casier 24', cat: 'Sucrerie', pleins: 54, vides: 118, seuil: 80, prix: 6000, achat: 5300, consigne: true, c: ['#FDECEA', '#B42318'], ab: 'CC' },
    { id: 'top30', nom: 'Top Ananas', fmt: '30 cl · casier 24', cat: 'Sucrerie', pleins: 147, vides: 67, seuil: 60, prix: 5400, achat: 4800, consigne: true, c: ['#FEF6D8', '#8A6100'], ab: 'TA' },
    { id: 'pss15', nom: 'Eau minérale', fmt: '1,5 L · pack 6', cat: 'Eau', pleins: 220, vides: 0, seuil: 80, prix: 2700, achat: 2300, consigne: false, c: ['#E3F3EC', '#0F7B5F'], ab: 'EM' }
  ];

  var CLIENTS = [
    { id: 1, nom: 'Maquis Le Bon Coin', type: 'Maquis', quartier: 'Fifadji', tel: '+229 01 97 00 00 01', dette: 845000, emb: 64, plafond: 800000, retard: 18 },
    { id: 2, nom: 'Bar La Détente', type: 'Bar', quartier: 'Houéyiho', tel: '+229 01 96 00 00 02', dette: 612500, emb: 41, plafond: 1000000, retard: 6 },
    { id: 3, nom: 'Hôtel Les Cocotiers', type: 'Hôtel', quartier: 'Haie Vive', tel: '+229 01 95 00 00 03', dette: 540000, emb: 0, plafond: 2000000, retard: 0 },
    { id: 4, nom: 'Buvette Chez Tantie Rose', type: 'Buvette', quartier: 'Vèdoko', tel: '+229 01 94 00 00 04', dette: 398000, emb: 37, plafond: 400000, retard: 12 },
    { id: 5, nom: 'Supérette Akpakpa', type: 'Boutique', quartier: 'Akpakpa', tel: '+229 01 93 00 00 05', dette: 327000, emb: 22, plafond: 600000, retard: 3 },
    { id: 6, nom: 'Maquis Le Palmier', type: 'Maquis', quartier: 'Agla', tel: '+229 01 92 00 00 06', dette: 284500, emb: 29, plafond: 500000, retard: 9 },
    { id: 7, nom: 'Bar Le Rendez-vous', type: 'Bar', quartier: 'Cadjèhoun', tel: '+229 01 91 00 00 07', dette: 236000, emb: 18, plafond: 500000, retard: 0 },
    { id: 8, nom: 'Traiteur Saveurs du Sud', type: 'Événementiel', quartier: 'Fidjrossè', tel: '+229 01 90 00 00 08', dette: 222000, emb: 54, plafond: 700000, retard: 4 }
  ];

  var VENTES = [
    { h: '18:42', client: 'Maquis Le Palmier', art: '10 × Beaufort, 5 × Coca-Cola', mt: 108000, pay: 'Crédit', v: 'Arnaud' },
    { h: '18:15', client: 'Comptoir', art: '2 × Castel', mt: 14400, pay: 'Espèces', v: 'Arnaud' },
    { h: '17:58', client: 'Bar La Détente', art: '15 × Béninoise, 4 × Guinness', mt: 156600, pay: 'MTN MoMo', v: 'Grâce' },
    { h: '17:20', client: 'Hôtel Les Cocotiers', art: '20 × Beaufort, 10 × Eau 1,5 L', mt: 183000, pay: 'Virement', v: 'Grâce' },
    { h: '16:47', client: 'Comptoir', art: '1 × Guinness, 1 × Top Ananas', mt: 19800, pay: 'Moov Money', v: 'Arnaud' },
    { h: '16:05', client: 'Buvette Chez Tantie Rose', art: '8 × Castel, 6 × Top Ananas', mt: 90000, pay: 'Espèces', v: 'Grâce' }
  ];

  var MOUVEMENTS = [
    { d: '23/11 07:30', type: 'Entrée', lib: 'Réception SOBEBRA — BL n° 48213', prod: 'Beaufort 65 cl', q: '+200', vides: '−200 rendus', u: 'Arnaud' },
    { d: '23/11 07:30', type: 'Entrée', lib: 'Réception SOBEBRA — BL n° 48213', prod: 'Castel 65 cl', q: '+120', vides: '−120 rendus', u: 'Arnaud' },
    { d: '23/11 18:42', type: 'Sortie', lib: 'Vente V-1093 — Maquis Le Palmier', prod: 'Beaufort 65 cl', q: '−10', vides: '+6 reçus', u: 'Arnaud' },
    { d: '23/11 17:58', type: 'Sortie', lib: 'Vente V-1091 — Bar La Détente', prod: 'La Béninoise 65 cl', q: '−15', vides: '+15 reçus', u: 'Grâce' },
    { d: '23/11 14:10', type: 'Casse', lib: 'Casse au déchargement', prod: 'Coca-Cola 30 cl', q: '−1', vides: '—', u: 'Grâce' },
    { d: '22/11 21:05', type: 'Inventaire', lib: 'Écart inventaire du soir', prod: 'Castel 65 cl', q: '−3', vides: '—', u: 'Système' }
  ];

  window.DP = { PRODUITS: PRODUITS, CLIENTS: CLIENTS, VENTES: VENTES, MOUVEMENTS: MOUVEMENTS, CONSIGNE_CASIER: CONSIGNE_CASIER };

  /* ---------- Utilitaires ---------- */
  function fcfa(n) { return Math.round(n).toLocaleString('fr-FR').replace(/ | /g, ' ') + ' FCFA'; }
  function nb(n) { return Math.round(n).toLocaleString('fr-FR').replace(/ | /g, ' '); }
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  window.fcfa = fcfa; window.nb = nb;

  function toast(msg) {
    var t = $('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('show'); }, 2800);
  }
  window.toast = toast;

  function statut(p) {
    if (p.pleins < p.seuil * 0.5) return '<span class="badge t-red">Rupture proche</span>';
    if (p.pleins < p.seuil) return '<span class="badge t-amber">Stock bas</span>';
    return '<span class="badge t-green">OK</span>';
  }
  function dot(p) { return '<span class="dot" style="background:' + p.c[0] + ';color:' + p.c[1] + '">' + p.ab + '</span>'; }
  function payBadge(p) {
    var m = { 'Espèces': 't-green', 'MTN MoMo': 't-amber', 'Moov Money': 't-blue', 'Crédit': 't-red', 'Virement': 't-blue' };
    return '<span class="badge ' + (m[p] || 't-blue') + '">' + p + '</span>';
  }

  /* ---------- Menu latéral ---------- */
  var NAV = [
    ['index.html', 'grid', 'Tableau de bord', 'dash'],
    ['vente.html', 'cart', 'Nouvelle vente', 'vente'],
    ['stocks.html', 'crate', 'Stocks & emballages', 'stocks', 2],
    ['appro.html', 'truck', 'Approvisionnement', 'appro'],
    ['inventaire.html', 'scale', 'Inventaire', 'inventaire'],
    ['clients.html', 'users', 'Clients & crédits', 'clients'],
    ['caisse.html', 'wallet', 'Caisse', 'caisse'],
    ['rapports.html', 'chart', 'Rapports', 'rapports'],
    ['parametres.html', 'gear', 'Paramètres', 'parametres']
  ];
  function renderNav() {
    var side = $('.side'); if (!side) return;
    var page = document.body.getAttribute('data-page');
    var h = '<div class="logo"><div class="logo-mark">' + ico('crate') + '</div><div class="logo-t"><div class="brand">DépôtPro</div><small>Dépôt Fifadji · Cotonou</small></div></div>';
    h += '<div class="nav-sec">Opérations</div>';
    NAV.forEach(function (n, i) {
      if (i === 5) h += '<div class="nav-sec">Gestion</div>';
      h += '<a class="nl' + (page === n[3] ? ' on' : '') + '" href="' + n[0] + '"' + (page === n[3] ? ' aria-current="page"' : '') + ' title="' + n[2] + '">' + ico(n[1]) + '<span class="nl-t">' + n[2] + '</span>' + (n[4] ? '<span class="pill">' + n[4] + '</span>' : '') + '</a>';
    });
    h += '<div class="side-foot"><div class="avatar">AK</div><div class="side-foot-t"><b>Arnaud K.</b><span>Gérant · Équipe jour</span></div></div>';
    side.innerHTML = h;
    side.insertAdjacentHTML('afterend', '<button type="button" class="nl-toggle" data-collapse aria-expanded="true" aria-label="Réduire le menu" title="Réduire le menu">' + ico('collapse') + '</button>');
    var root = document.documentElement, btn = $('[data-collapse]');
    function setMini(on) {
      root.classList.toggle('nav-mini', on);
      btn.setAttribute('aria-expanded', !on);
      btn.setAttribute('title', on ? 'Agrandir le menu' : 'Réduire le menu');
      btn.setAttribute('aria-label', on ? 'Agrandir le menu' : 'Réduire le menu');
      try { localStorage.setItem('dp-nav-mini', on ? '1' : '0'); } catch (e) {}
    }
    var saved = false; try { saved = localStorage.getItem('dp-nav-mini') === '1'; } catch (e) {}
    setMini(saved);
    btn.addEventListener('click', function () { setMini(!root.classList.contains('nav-mini')); });
    var top = $('.topbar');
    if (top) {
      top.innerHTML = '<button type="button" aria-label="Ouvrir le menu" data-menu>' + ico('menu') + '</button><span class="brand">DépôtPro</span><span class="avatar">AK</span>';
      $('[data-menu]').addEventListener('click', function (e) { e.stopPropagation(); side.classList.toggle('open'); });
      document.addEventListener('click', function (e) { if (side.classList.contains('open') && !side.contains(e.target)) side.classList.remove('open'); });
    }
    document.querySelectorAll('[data-soon]').forEach(function (a) {
      a.addEventListener('click', function (e) { e.preventDefault(); toast('Module prévu dans la version complète.'); });
    });
  }

  /* ---------- Tableau de bord ---------- */
  function initDash() {
    var jours = [['Mar', 980], ['Mer', 1120], ['Jeu', 870], ['Ven', 1540], ['Sam', 1890], ['Dim', 1310], ['Lun', 1284]];
    var max = 1890;
    $('#bars').innerHTML = jours.map(function (j, i) {
      return '<div class="bar' + (i === 6 ? ' today' : '') + '"><em>' + (j[1] / 1000).toFixed(2).replace('.', ',') + ' M</em><i style="height:' + Math.round(j[1] / max * 140) + 'px"></i><span>' + j[0] + '</span></div>';
    }).join('');
    $('#ventes').innerHTML = VENTES.map(function (v) {
      return '<tr><td>' + v.h + '</td><td><b style="font-weight:600">' + esc(v.client) + '</b></td><td style="color:var(--muted)">' + esc(v.art) + '</td><td class="num"><b>' + fcfa(v.mt) + '</b></td><td>' + payBadge(v.pay) + '</td><td>' + v.v + '</td></tr>';
    }).join('');
    var top = PRODUITS.slice().sort(function (a, b) { return (a.pleins / a.seuil) - (b.pleins / b.seuil); }).slice(0, 5);
    $('#niveaux').innerHTML = top.map(function (p) {
      var pct = Math.min(100, Math.round(p.pleins / (p.seuil * 2.5) * 100));
      var col = p.pleins < p.seuil * 0.5 ? 'var(--red)' : p.pleins < p.seuil ? '#D08A1E' : 'var(--green)';
      return '<div class="row" style="align-items:center"><div class="prod">' + dot(p) + '<div><b>' + p.nom + '</b><span>' + nb(p.pleins) + ' casiers · seuil ' + p.seuil + '</span></div></div><div class="gauge" style="width:110px"><i style="width:' + pct + '%;background:' + col + '"></i></div></div>';
    }).join('');
  }

  /* ---------- Stocks ---------- */
  function initStocks() {
    var tot = PRODUITS.reduce(function (a, p) { a.pl += p.pleins; a.vi += p.vides; a.val += p.pleins * p.achat; if (p.pleins < p.seuil) a.bas++; return a; }, { pl: 0, vi: 0, val: 0, bas: 0 });
    $('#k-pleins').textContent = nb(tot.pl);
    $('#k-vides').textContent = nb(tot.vi);
    $('#k-valeur').textContent = fcfa(tot.val);
    $('#k-bas').textContent = tot.bas;
    function draw(q) {
      q = (q || '').toLowerCase();
      $('#stock').innerHTML = PRODUITS.filter(function (p) { return (p.nom + ' ' + p.cat).toLowerCase().indexOf(q) > -1; }).map(function (p) {
        return '<tr><td><div class="prod">' + dot(p) + '<div><b>' + p.nom + '</b><span>' + p.fmt + '</span></div></div></td><td>' + p.cat + '</td><td class="num"><b>' + nb(p.pleins) + '</b></td><td class="num">' + (p.consigne ? nb(p.vides) : '<span style="color:var(--muted)">Non consigné</span>') + '</td><td class="num">' + p.seuil + '</td><td class="num">' + fcfa(p.prix) + '</td><td class="num">' + fcfa(p.pleins * p.achat) + '</td><td>' + statut(p) + '</td></tr>';
      }).join('');
    }
    draw();
    $('#q').addEventListener('input', function (e) { draw(e.target.value); });
    $('#mvts').innerHTML = MOUVEMENTS.map(function (m) {
      var t = { 'Entrée': 't-green', 'Sortie': 't-blue', 'Casse': 't-red', 'Inventaire': 't-amber' }[m.type];
      return '<tr><td>' + m.d + '</td><td><span class="badge ' + t + '">' + m.type + '</span></td><td>' + esc(m.lib) + '</td><td>' + m.prod + '</td><td class="num"><b>' + m.q + '</b></td><td class="num">' + m.vides + '</td><td>' + m.u + '</td></tr>';
    }).join('');
    document.querySelectorAll('[data-tab]').forEach(function (b) {
      b.addEventListener('click', function () {
        document.querySelectorAll('[data-tab]').forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
        document.querySelectorAll('[data-panel]').forEach(function (p) { p.hidden = p.getAttribute('data-panel') !== b.getAttribute('data-tab'); });
      });
    });
  }

  /* ---------- Vente (caisse enregistreuse) ---------- */
  function initVente() {
    var panier = {}; var pay = 'Espèces'; var embMode = 'payer';
    var sel = $('#client');
    sel.innerHTML = '<option value="0">Client comptoir (passage)</option>' + CLIENTS.map(function (c) { return '<option value="' + c.id + '">' + esc(c.nom) + ' — ' + c.quartier + '</option>'; }).join('');
    $('#prods').innerHTML = PRODUITS.map(function (p) {
      return '<button type="button" class="pcard" data-add="' + p.id + '">' + dot(p).replace('class="dot"', 'class="dot" aria-hidden="true"') + '<b>' + p.nom + '</b><span>' + p.fmt + ' · ' + nb(p.pleins) + ' en stock</span><strong>' + fcfa(p.prix) + '</strong></button>';
    }).join('');
    document.querySelectorAll('[data-add]').forEach(function (b) {
      b.addEventListener('click', function () { var id = b.getAttribute('data-add'); panier[id] = (panier[id] || 0) + 1; draw(); });
    });
    function get(id) { for (var i = 0; i < PRODUITS.length; i++) if (PRODUITS[i].id === id) return PRODUITS[i]; }
    function draw() {
      var ids = Object.keys(panier).filter(function (k) { return panier[k] > 0; });
      var st = 0, cons = 0;
      $('#lines').innerHTML = ids.length ? ids.map(function (id) {
        var p = get(id), q = panier[id]; st += p.prix * q; if (p.consigne) cons += q;
        return '<div class="line"><div><b>' + p.nom + '</b><span>' + p.fmt + ' · ' + fcfa(p.prix) + '</span></div><div class="qty"><button type="button" aria-label="Retirer un casier de ' + p.nom + '" data-m="' + id + '">−</button><output>' + q + '</output><button type="button" aria-label="Ajouter un casier de ' + p.nom + '" data-p="' + id + '">+</button></div><b style="font-variant-numeric:tabular-nums;min-width:96px;text-align:right">' + fcfa(p.prix * q) + '</b></div>';
      }).join('') : '<div class="empty">Touchez un produit pour l\'ajouter au ticket</div>';
      document.querySelectorAll('[data-m]').forEach(function (b) { b.onclick = function () { panier[b.getAttribute('data-m')]--; draw(); }; });
      document.querySelectorAll('[data-p]').forEach(function (b) { b.onclick = function () { panier[b.getAttribute('data-p')]++; draw(); }; });
      var rendus = Math.max(0, parseInt($('#rendus').value, 10) || 0);
      var manque = Math.max(0, cons - rendus);
      var consMt = embMode === 'payer' ? manque * CONSIGNE_CASIER : 0;
      $('#t-st').textContent = fcfa(st);
      $('#t-cons-lbl').textContent = 'Casiers consignés sortis / rendus';
      $('#t-cons').textContent = cons + ' / ' + rendus;
      $('#t-manque').textContent = manque ? (embMode === 'payer' ? fcfa(consMt) + ' (' + manque + ' casier' + (manque > 1 ? 's' : '') + ')' : manque + ' casier' + (manque > 1 ? 's' : '') + ' au compte client') : 'Aucun';
      $('#t-tot').textContent = fcfa(st + consMt);
      $('#emb-box').hidden = manque === 0;
      var isComptoir = sel.value === '0';
      $('[data-pay="Crédit"]').disabled = isComptoir;
      $('[data-emb="compte"]').disabled = isComptoir;
      if (isComptoir && pay === 'Crédit') setPay('Espèces');
      if (isComptoir && embMode === 'compte') setEmb('payer');
      $('#valider').disabled = !ids.length;
    }
    function setPay(v) { pay = v; document.querySelectorAll('[data-pay]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-pay') === v); b.setAttribute('aria-pressed', b.getAttribute('data-pay') === v); }); }
    function setEmb(v) { embMode = v; document.querySelectorAll('[data-emb]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-emb') === v); b.setAttribute('aria-pressed', b.getAttribute('data-emb') === v); }); draw(); }
    document.querySelectorAll('[data-pay]').forEach(function (b) { b.addEventListener('click', function () { setPay(b.getAttribute('data-pay')); }); });
    document.querySelectorAll('[data-emb]').forEach(function (b) { b.addEventListener('click', function () { setEmb(b.getAttribute('data-emb')); }); });
    $('#rendus').addEventListener('input', draw);
    $('#scan').addEventListener('input', function (e) {
      var q = e.target.value.toLowerCase();
      document.querySelectorAll('[data-add]').forEach(function (b) { b.hidden = b.textContent.toLowerCase().indexOf(q) === -1; });
    });
    sel.addEventListener('change', draw);
    $('#valider').addEventListener('click', function () {
      var n = 'V-' + (1094 + Math.floor(Math.random() * 5));
      toast('Vente ' + n + ' enregistrée · ' + $('#t-tot').textContent + ' · ' + pay + '. Stock mis à jour.');
      panier = {}; $('#rendus').value = 0; draw();
    });
    $('#vider').addEventListener('click', function () { panier = {}; draw(); });
    panier.bft65 = 10; panier.coc30 = 5; $('#rendus').value = 12;
    setPay('Espèces'); draw();
  }

  /* ---------- Approvisionnement ---------- */
  function initAppro() {
    var rows = PRODUITS.filter(function (p) { return p.id !== 'pss15'; }).slice(0, 5);
    var def = { bnn65: 150, bft65: 0, cst65: 80, gns33: 0, mlt33: 40 };
    $('#rec').innerHTML = rows.map(function (p) {
      return '<tr><td><div class="prod">' + dot(p) + '<div><b>' + p.nom + '</b><span>' + p.fmt + '</span></div></div></td><td class="num">' + nb(p.pleins) + '</td><td class="num"><label class="sr" style="position:absolute;left:-9999px" for="r-' + p.id + '">Casiers reçus ' + p.nom + '</label><input class="input numin" id="r-' + p.id + '" type="number" min="0" value="' + (def[p.id] || 0) + '" data-r="' + p.id + '"></td><td class="num">' + fcfa(p.achat) + '</td><td class="num"><b data-l="' + p.id + '">—</b></td></tr>';
    }).join('');
    function calc() {
      var tot = 0, cas = 0;
      rows.forEach(function (p) { var q = Math.max(0, parseInt($('[data-r="' + p.id + '"]').value, 10) || 0); cas += q; tot += q * p.achat; $('[data-l="' + p.id + '"]').textContent = fcfa(q * p.achat); });
      var vides = Math.max(0, parseInt($('#vides-rendus').value, 10) || 0);
      var manq = Math.max(0, cas - vides);
      $('#a-cas').textContent = nb(cas) + ' casiers';
      $('#a-mt').textContent = fcfa(tot);
      $('#a-vides').textContent = nb(vides) + ' casiers';
      $('#a-cons').textContent = manq ? fcfa(manq * CONSIGNE_CASIER) + ' (' + manq + ' casiers)' : 'Aucune';
      $('#a-tot').textContent = fcfa(tot + manq * CONSIGNE_CASIER);
      $('#vides-dispo').textContent = 'Vides disponibles au dépôt : ' + nb(PRODUITS.reduce(function (a, p) { return a + p.vides; }, 0)) + ' casiers';
    }
    document.querySelectorAll('[data-r], #vides-rendus').forEach(function (i) { i.addEventListener('input', calc); });
    calc();
    $('#enreg').addEventListener('click', function () { toast('Réception enregistrée. Stock plein et stock de vides mis à jour.'); });
  }

  /* ---------- Clients ---------- */
  function initClients() {
    var tot = CLIENTS.reduce(function (a, c) { a.d += c.dette; a.e += c.emb; if (c.dette > c.plafond || c.retard > 10) a.r++; return a; }, { d: 0, e: 0, r: 0 });
    $('#c-dette').textContent = fcfa(tot.d);
    $('#c-emb').textContent = nb(tot.e);
    $('#c-risque').textContent = tot.r;
    var cur = 1;
    function etat(c) {
      if (c.dette > c.plafond) return '<span class="badge t-red">Plafond dépassé</span>';
      if (c.retard > 10) return '<span class="badge t-amber">Retard ' + c.retard + ' j</span>';
      return '<span class="badge t-green">À jour</span>';
    }
    function list(q) {
      q = (q || '').toLowerCase();
      $('#cli').innerHTML = CLIENTS.filter(function (c) { return (c.nom + c.quartier + c.type).toLowerCase().indexOf(q) > -1; }).map(function (c) {
        var pct = Math.min(100, Math.round(c.dette / c.plafond * 100));
        return '<tr class="click' + (c.id === cur ? ' sel' : '') + '" data-c="' + c.id + '" tabindex="0"><td><b style="font-weight:600">' + esc(c.nom) + '</b><div style="font-size:12px;color:var(--muted)">' + c.type + ' · ' + c.quartier + '</div></td><td class="num"><b>' + fcfa(c.dette) + '</b></td><td class="num">' + (c.emb ? c.emb + ' casiers' : '—') + '</td><td><div class="gauge"><i style="width:' + pct + '%;background:' + (pct >= 100 ? 'var(--red)' : pct > 75 ? '#D08A1E' : 'var(--green)') + '"></i></div><div style="font-size:12px;color:var(--muted);margin-top:4px">' + pct + ' % de ' + fcfa(c.plafond) + '</div></td><td>' + etat(c) + '</td></tr>';
      }).join('');
      document.querySelectorAll('[data-c]').forEach(function (tr) {
        function go() { cur = +tr.getAttribute('data-c'); list($('#q').value); detail(); }
        tr.addEventListener('click', go);
        tr.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      });
    }
    function detail() {
      var c = CLIENTS.filter(function (x) { return x.id === cur; })[0];
      $('#detail').innerHTML = '<h3>' + esc(c.nom) + '</h3><div class="meta">' + c.type + ' · ' + c.quartier + ' · ' + c.tel + '</div>' +
        '<div class="mini"><div><span>Doit en argent</span><b>' + fcfa(c.dette) + '</b></div><div><span>Emballages dus</span><b>' + c.emb + ' casiers</b></div><div><span>Plafond de crédit</span><b>' + fcfa(c.plafond) + '</b></div><div><span>Plus ancienne facture</span><b>' + (c.retard ? c.retard + ' jours' : 'À jour') + '</b></div></div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px"><button type="button" class="btn pri sm" data-act="pay">' + ico('wallet') + 'Encaisser un paiement</button><button type="button" class="btn sm" data-act="emb">' + ico('crate') + 'Retour d\'emballages</button><button type="button" class="btn sm" data-act="wa">' + ico('send') + 'Relancer (SMS / WhatsApp)</button></div>' +
        '<h2 style="font-size:15px;margin:22px 0 4px">Derniers mouvements</h2><div class="hist">' +
        '<div><span>23/11 · Vente V-1093 à crédit</span><b>+ ' + fcfa(Math.round(c.dette * 0.13 / 100) * 100) + '</b></div>' +
        '<div><span>21/11 · Paiement MTN MoMo</span><b style="color:var(--green)">− ' + fcfa(150000) + '</b></div>' +
        '<div><span>21/11 · Retour de 12 casiers vides</span><b>− 12 emb.</b></div>' +
        '<div><span>18/11 · Vente V-1047 à crédit</span><b>+ ' + fcfa(Math.round(c.dette * 0.3 / 100) * 100) + '</b></div></div>';
      $('#detail').querySelectorAll('[data-act]').forEach(function (b) {
        b.addEventListener('click', function () {
          var a = b.getAttribute('data-act');
          toast(a === 'wa' ? 'Relance envoyée à ' + c.nom + ' : solde de ' + fcfa(c.dette) + ' et ' + c.emb + ' casiers à rendre.' : a === 'pay' ? 'Écran d\'encaissement (espèces, MoMo, Moov) — version complète.' : 'Saisie du retour d\'emballages — version complète.');
        });
      });
    }
    list(); detail();
    $('#q').addEventListener('input', function (e) { list(e.target.value); });
  }

  /* ---------- Caisse ---------- */
  function initCaisse() {
    var att = { esp: 642300, mtn: 384600, moov: 74100 };
    function calc() {
      var esp = parseInt($('#compte').value, 10) || 0;
      var ec = esp - att.esp;
      $('#ecart').innerHTML = ec === 0 ? '<span class="badge t-green">Caisse juste</span>' : '<span class="badge ' + (ec < 0 ? 't-red' : 't-amber') + '">' + (ec < 0 ? 'Manquant ' : 'Excédent ') + fcfa(Math.abs(ec)) + '</span>';
    }
    $('#compte').addEventListener('input', calc); calc();
    $('#cloturer').addEventListener('click', function () { toast('Caisse clôturée. Rapport envoyé au propriétaire sur WhatsApp.'); });
  }


  /* ---------- Inventaire ---------- */
  function initInventaire() {
    // quantités comptées pré-remplies (démo) : quelques écarts réalistes
    var compte = { bnn65: [38, 142], bft65: [412, 96], cst65: [262, 88], gns33: [184, 59], mlt33: [96, 40], coc30: [53, 120], top30: [147, 67], pss15: [218, 0] };
    var motifs = ['— Choisir —', 'Casse', 'Perte / vol', 'Erreur de saisie', 'Dégustation / offert', 'Non justifié'];
    var motifDef = { cst65: 'Non justifié', gns33: 'Perte / vol', coc30: 'Casse', pss15: 'Erreur de saisie' };
    $('#inv').innerHTML = PRODUITS.map(function (p) {
      var c = compte[p.id];
      var opts = motifs.map(function (m) { return '<option' + (motifDef[p.id] === m ? ' selected' : '') + '>' + m + '</option>'; }).join('');
      return '<tr data-row="' + p.id + '"><td><div class="prod">' + dot(p) + '<div><b>' + p.nom + '</b><span>' + p.fmt + '</span></div></div></td>' +
        '<td class="num theo">' + nb(p.pleins) + '</td>' +
        '<td class="num"><label style="position:absolute;left:-9999px" for="cp-' + p.id + '">Pleins comptés ' + p.nom + '</label><input class="input numin" id="cp-' + p.id + '" type="number" min="0" inputmode="numeric" value="' + c[0] + '" data-cp="' + p.id + '"></td>' +
        '<td class="num" data-ep="' + p.id + '"></td>' +
        '<td class="num theo">' + (p.consigne ? nb(p.vides) : '—') + '</td>' +
        '<td class="num">' + (p.consigne ? '<label style="position:absolute;left:-9999px" for="cv-' + p.id + '">Vides comptés ' + p.nom + '</label><input class="input numin" id="cv-' + p.id + '" type="number" min="0" inputmode="numeric" value="' + c[1] + '" data-cv="' + p.id + '">' : '<span style="color:var(--muted)">Non consigné</span>') + '</td>' +
        '<td class="num" data-ev="' + p.id + '"></td>' +
        '<td class="num" data-val="' + p.id + '"></td>' +
        '<td><label style="position:absolute;left:-9999px" for="m-' + p.id + '">Motif ' + p.nom + '</label><select class="input" id="m-' + p.id + '" data-mo="' + p.id + '" style="min-width:170px">' + opts + '</select></td></tr>';
    }).join('');
    function ec(n) { return n === 0 ? '<span style="color:var(--muted)">0</span>' : '<b class="' + (n < 0 ? 'dn' : 'up') + '">' + (n > 0 ? '+' : '−') + Math.abs(n) + '</b>'; }
    function calc() {
      var nbComptes = 0, nbEc = 0, ep = 0, ev = 0, val = 0, sansMotif = 0;
      PRODUITS.forEach(function (p) {
        var ip = $('[data-cp="' + p.id + '"]'), iv = $('[data-cv="' + p.id + '"]');
        var cp = ip.value === '' ? null : +ip.value;
        var cv = iv ? (iv.value === '' ? null : +iv.value) : p.vides;
        if (cp !== null) nbComptes++;
        var dp = cp === null ? 0 : cp - p.pleins;
        var dv = cv === null || !p.consigne ? 0 : cv - p.vides;
        var v = dp * p.achat + dv * (CONSIGNE_CASIER);
        $('[data-ep="' + p.id + '"]').innerHTML = cp === null ? '—' : ec(dp);
        $('[data-ev="' + p.id + '"]').innerHTML = p.consigne ? (cv === null ? '—' : ec(dv)) : '—';
        $('[data-val="' + p.id + '"]').innerHTML = v === 0 ? '<span style="color:var(--muted)">—</span>' : '<b class="' + (v < 0 ? 'dn' : 'up') + '">' + (v > 0 ? '+' : '−') + fcfa(Math.abs(v)) + '</b>';
        var row = $('[data-row="' + p.id + '"]');
        var has = dp !== 0 || dv !== 0;
        row.style.background = has ? '#FFFAF2' : '';
        var mo = $('[data-mo="' + p.id + '"]');
        mo.disabled = !has; if (!has) mo.selectedIndex = 0;
        if (has) { nbEc++; if (mo.selectedIndex === 0) sansMotif++; }
        ep += dp; ev += dv; val += dp * p.achat;
      });
      $('#i-comptes').textContent = nbComptes + ' / ' + PRODUITS.length;
      $('#i-ecarts').textContent = nbEc;
      $('#i-pleins').innerHTML = (ep > 0 ? '+' : ep < 0 ? '−' : '') + Math.abs(ep) + ' <small>casiers</small>';
      $('#i-valeur').textContent = 'Valeur : ' + (val < 0 ? '−' : '') + fcfa(Math.abs(val)) + ' (prix d\'achat)';
      $('#i-vides').innerHTML = (ev > 0 ? '+' : ev < 0 ? '−' : '') + Math.abs(ev) + ' <small>casiers</small>';
      $('#i-cons').textContent = 'Consigne : ' + (ev < 0 ? '−' : ev > 0 ? '+' : '') + fcfa(Math.abs(ev) * CONSIGNE_CASIER);
      return sansMotif;
    }
    document.querySelectorAll('[data-cp],[data-cv]').forEach(function (i) { i.addEventListener('input', calc); });
    $('#aveugle').addEventListener('change', function (e) {
      var on = e.target.checked;
      document.querySelectorAll('.theo, .th-theo').forEach(function (c) { c.style.visibility = on ? 'hidden' : ''; });
      document.querySelectorAll('[data-ep],[data-ev],[data-val]').forEach(function (c) { c.style.visibility = on ? 'hidden' : ''; });
      $('#aveugle-note').textContent = on ? 'Mode aveugle activé : stock théorique et écarts masqués jusqu\'à la validation par le contrôleur.' : 'Le comptage à l\'aveugle masque le stock théorique, pour que la personne qui compte ne puisse pas recopier les chiffres.';
    });
    $('#valider-inv').addEventListener('click', function () {
      var manq = calc();
      if (manq) { toast(manq + ' écart' + (manq > 1 ? 's' : '') + ' sans motif : choisissez un motif avant de valider.'); return; }
      toast('Inventaire validé. Stock ajusté, écarts tracés et rapport envoyé au propriétaire.');
    });
    calc();
  }

  /* ---------- Rapports ---------- */
  function initRapports() {
    // casiers vendus par produit sur la période (démo)
    var VENDU = {
      semaine: { bnn65: 182, bft65: 356, cst65: 241, gns33: 88, mlt33: 64, coc30: 131, top30: 97, pss15: 74 },
      mois: { bnn65: 742, bft65: 1468, cst65: 1012, gns33: 361, mlt33: 270, coc30: 548, top30: 402, pss15: 318 },
      trimestre: { bnn65: 2210, bft65: 4380, cst65: 2985, gns33: 1066, mlt33: 802, coc30: 1640, top30: 1188, pss15: 940 }
    };
    var PER = {
      semaine: { sub: 'Par jour, en millions de FCFA', prev: '+8 %', pertes: 4, pertesV: 26900, tickets: 312,
        bars: [['Mar', 0.98], ['Mer', 1.12], ['Jeu', 0.87], ['Ven', 1.54], ['Sam', 1.89], ['Dim', 1.31], ['Lun', 1.28]] },
      mois: { sub: 'Par semaine, en millions de FCFA', prev: '+5 %', pertes: 17, pertesV: 118400, tickets: 1284,
        bars: [['S44', 7.6], ['S45', 8.4], ['S46', 9.1], ['S47', 8.8], ['S48', 9.0]] },
      trimestre: { sub: 'Par mois, en millions de FCFA', prev: '+11 %', pertes: 46, pertesV: 312700, tickets: 3790,
        bars: [['Sept.', 29.4], ['Oct.', 33.8], ['Nov.', 37.5]] }
    };
    var PAY = { 'Espèces': 0.47, 'MTN MoMo': 0.27, 'Moov Money': 0.07, 'Crédit': 0.16, 'Virement': 0.03 };
    var PAYC = { 'Espèces': 'var(--green)', 'MTN MoMo': '#D08A1E', 'Moov Money': 'var(--blue)', 'Crédit': 'var(--red)', 'Virement': '#6B7F88' };
    var VEND = [['Arnaud K.', 0.54, 0], ['Grâce A.', 0.38, -2500], ['Équipe soir', 0.08, 1200]];
    var PERTES = [
      ['23/11', 'Casse', 'Coca-Cola 30 cl', '−1 casier', 5300, 'Casse au déchargement', 'Grâce A.'],
      ['22/11', 'Inventaire', 'Castel 65 cl', '−3 casiers', 19350, 'Non justifié', 'Contrôle du soir'],
      ['22/11', 'Caisse', 'Caisse 1 · équipe jour', '—', 2500, 'Monnaie rendue en trop', 'Arnaud K.'],
      ['20/11', 'Inventaire', 'Guinness 33 cl', '−2 vides', 7200, 'Perte / vol', 'Contrôle du soir'],
      ['19/11', 'Casse', 'La Béninoise 65 cl', '−1 casier', 5900, 'Chute du diable', 'Magasin']
    ];
    function dec(n, d) { return n.toFixed(d).replace('.', ','); }
    function draw(per) {
      var d = PER[per], v = VENDU[per];
      var ca = 0, marge = 0, cas = 0, vides = 0;
      var lignes = PRODUITS.map(function (p) {
        var q = v[p.id], c = q * p.prix, m = q * (p.prix - p.achat);
        ca += c; marge += m; cas += q; if (p.consigne) vides += q;
        return { p: p, q: q, ca: c, m: m };
      }).sort(function (a, b) { return b.ca - a.ca; });
      $('#r-ca').innerHTML = dec(ca / 1e6, 1) + ' <small>M FCFA</small>';
      $('#r-ca-n').innerHTML = '<span class="up">' + d.prev + '</span> vs période précédente · ' + nb(d.tickets) + ' tickets';
      $('#r-marge').innerHTML = dec(marge / 1e6, 2) + ' <small>M FCFA</small>';
      $('#r-marge-n').textContent = 'Taux de marge moyen : ' + dec(marge / ca * 100, 1) + ' %';
      $('#r-cas').innerHTML = nb(cas) + ' <small>casiers</small>';
      $('#r-cas-n').textContent = 'Panier moyen : ' + fcfa(ca / d.tickets);
      $('#r-pertes').innerHTML = nb(d.pertesV) + ' <small>FCFA</small>';
      $('#r-pertes-n').innerHTML = '<span class="dn">' + d.pertes + ' casiers</span> · ' + dec(d.pertesV / ca * 100, 2) + ' % du CA';
      $('#r-evo-sub').textContent = d.sub;
      var tot = d.bars.reduce(function (a, b) { return a + b[1]; }, 0);
      $('#r-evo-badge').textContent = 'Total : ' + dec(tot, 1) + ' M FCFA';
      var max = Math.max.apply(null, d.bars.map(function (b) { return b[1]; }));
      $('#r-bars').innerHTML = d.bars.map(function (b, i) {
        return '<div class="bar' + (i === d.bars.length - 1 ? ' today' : '') + '"><em>' + dec(b[1], b[1] < 10 ? 2 : 1) + ' M</em><i style="height:' + Math.round(b[1] / max * 140) + 'px"></i><span>' + b[0] + '</span></div>';
      }).join('');
      $('#r-pay').innerHTML = Object.keys(PAY).map(function (k) {
        var pct = Math.round(PAY[k] * 100);
        return '<div class="row" style="flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between;gap:10px"><span>' + k + '</span><b>' + fcfa(ca * PAY[k]) + ' · ' + pct + ' %</b></div><div class="gauge"><i style="width:' + pct + '%;background:' + PAYC[k] + '"></i></div></div>';
      }).join('');
      $('#r-prod').innerHTML = lignes.map(function (l) {
        var part = Math.round(l.ca / ca * 100);
        return '<tr><td><div class="prod">' + dot(l.p) + '<div><b>' + l.p.nom + '</b><span>' + l.p.fmt + '</span></div></div></td><td>' + l.p.cat + '</td><td class="num"><b>' + nb(l.q) + '</b></td><td class="num">' + fcfa(l.ca) + '</td><td class="num">' + fcfa(l.m) + '</td><td class="num">' + dec(l.m / l.ca * 100, 1) + ' %</td><td><div style="display:flex;align-items:center;gap:8px"><div class="gauge" style="flex:1"><i style="width:' + Math.min(100, part * 3) + '%;background:var(--green)"></i></div><span style="font-size:12px;color:var(--muted);min-width:34px;text-align:right">' + part + ' %</span></div></td></tr>';
      }).join('');
      var rendus = Math.round(vides * 0.86), compte = Math.round(vides * 0.09), payes = vides - rendus - compte;
      $('#r-emb').innerHTML =
        '<div class="row"><span>Casiers consignés sortis</span><b>' + nb(vides) + '</b></div>' +
        '<div class="row"><span>Vides rapportés par les clients</span><b>' + nb(rendus) + ' (' + Math.round(rendus / vides * 100) + ' %)</b></div>' +
        '<div class="row"><span>Ajoutés aux comptes clients</span><b>' + nb(compte) + '</b></div>' +
        '<div class="row"><span>Consignes encaissées</span><b>' + nb(payes) + ' casiers · ' + fcfa(payes * CONSIGNE_CASIER) + '</b></div>' +
        '<div class="row"><span>Vides rendus au fournisseur</span><b>' + nb(Math.round(vides * 0.93)) + '</b></div>' +
        '<div class="row total"><span>Valeur des casiers chez les clients</span><b>' + fcfa(265 * CONSIGNE_CASIER) + '</b></div>';
      $('#r-vend').innerHTML = VEND.map(function (x) {
        var e = x[2];
        return '<tr><td><b style="font-weight:600">' + x[0] + '</b></td><td class="num">' + nb(d.tickets * x[1]) + '</td><td class="num">' + fcfa(ca * x[1]) + '</td><td class="num">' + (e === 0 ? '<span class="badge t-green">Juste</span>' : '<b class="' + (e < 0 ? 'dn' : 'up') + '">' + (e > 0 ? '+' : '−') + fcfa(Math.abs(e)) + '</b>') + '</td></tr>';
      }).join('');
    }
    $('#r-pertes-tbl').innerHTML = PERTES.map(function (x) {
      var t = { 'Casse': 't-red', 'Inventaire': 't-amber', 'Caisse': 't-blue' }[x[1]];
      return '<tr><td>' + x[0] + '</td><td><span class="badge ' + t + '">' + x[1] + '</span></td><td>' + x[2] + '</td><td class="num">' + x[3] + '</td><td class="num"><b class="dn">−' + fcfa(x[4]) + '</b></td><td>' + x[5] + '</td><td>' + x[6] + '</td></tr>';
    }).join('');
    document.querySelectorAll('[data-per]').forEach(function (b) {
      b.addEventListener('click', function () {
        document.querySelectorAll('[data-per]').forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
        draw(b.getAttribute('data-per'));
      });
    });
    draw('semaine');
  }

  /* ---------- Paramètres ---------- */
  function initParametres() {
    var hid = 'style="position:absolute;left:-9999px"';
    $('#p-consigne').value = CONSIGNE_CASIER;
    $('#p-prod').innerHTML = PRODUITS.map(function (p) {
      return '<tr><td><div class="prod">' + dot(p) + '<div><b>' + p.nom + '</b><span>' + p.fmt + '</span></div></div></td><td>' + p.cat + '</td>' +
        '<td class="num"><label ' + hid + ' for="pa-' + p.id + '">Prix d’achat ' + p.nom + '</label><input class="input numin" style="width:110px" id="pa-' + p.id + '" type="number" min="0" step="50" value="' + p.achat + '" data-pa="' + p.id + '"></td>' +
        '<td class="num"><label ' + hid + ' for="pv-' + p.id + '">Prix de vente ' + p.nom + '</label><input class="input numin" style="width:110px" id="pv-' + p.id + '" type="number" min="0" step="50" value="' + p.prix + '" data-pv="' + p.id + '"></td>' +
        '<td class="num" data-mg="' + p.id + '"></td>' +
        '<td class="num"><label ' + hid + ' for="ps-' + p.id + '">Seuil ' + p.nom + '</label><input class="input numin" id="ps-' + p.id + '" type="number" min="0" value="' + p.seuil + '"></td>' +
        '<td><label class="opt" style="padding:0;border:0;align-items:center"><input type="checkbox"' + (p.consigne ? ' checked' : '') + ' aria-label="Produit consigné : ' + p.nom + '"><span>' + (p.consigne ? 'Oui' : 'Non') + '</span></label></td></tr>';
    }).join('');
    function marges() {
      PRODUITS.forEach(function (p) {
        var a = +$('[data-pa="' + p.id + '"]').value || 0, v = +$('[data-pv="' + p.id + '"]').value || 0, m = v - a;
        $('[data-mg="' + p.id + '"]').innerHTML = '<b class="' + (m <= 0 ? 'dn' : '') + '">' + fcfa(m) + '</b><div style="font-size:12px;color:var(--muted)">' + (v ? (m / v * 100).toFixed(1).replace('.', ',') : '0') + ' %</div>';
      });
    }
    document.querySelectorAll('[data-pa],[data-pv]').forEach(function (i) { i.addEventListener('input', marges); });
    $('#p-prod').querySelectorAll('input[type=checkbox]').forEach(function (c) {
      c.addEventListener('change', function () { c.nextElementSibling.textContent = c.checked ? 'Oui' : 'Non'; });
    });
    marges();

    var USERS = [
      ['Arnaud K.', 'Gérant', 'Jour', 'Aujourd’hui 07:02', 'Actif'],
      ['Grâce A.', 'Vendeuse', 'Jour', 'Aujourd’hui 07:15', 'Actif'],
      ['Romaric H.', 'Vendeur', 'Soir', 'Hier 18:58', 'Actif'],
      ['Sylvain D.', 'Magasinier', 'Jour', 'Aujourd’hui 06:50', 'Actif'],
      ['Ancien caissier', 'Vendeur', '—', '02/10/2026', 'Désactivé']
    ];
    $('#p-users').innerHTML = USERS.map(function (u) {
      var ini = u[0].split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
      return '<tr><td><div class="prod"><span class="avatar" style="width:32px;height:32px;font-size:12px">' + ini + '</span><b>' + esc(u[0]) + '</b></div></td><td>' + u[1] + '</td><td>' + u[2] + '</td><td>' + u[3] + '</td><td><span class="badge ' + (u[4] === 'Actif' ? 't-green' : 't-red') + '">' + u[4] + '</span></td></tr>';
    }).join('');
    var DROITS = [
      ['Encaisser une vente', 1, 1, 0], ['Vendre à crédit', 1, 1, 0], ['Annuler un ticket', 1, 0, 0],
      ['Réceptionner une livraison', 1, 0, 1], ['Saisir un inventaire', 1, 0, 1], ['Valider les écarts', 1, 0, 0],
      ['Clôturer la caisse', 1, 1, 0], ['Modifier les prix', 1, 0, 0], ['Voir les rapports', 1, 0, 0]
    ];
    var yes = '<span class="badge t-green">Oui</span>', no = '<span style="color:var(--muted)">—</span>';
    $('#p-droits').innerHTML = DROITS.map(function (d) {
      return '<tr><td>' + d[0] + '</td><td>' + (d[1] ? yes : no) + '</td><td>' + (d[2] ? yes : no) + '</td><td>' + (d[3] ? yes : no) + '</td></tr>';
    }).join('');

    var ALERTES = [
      ['Stock sous le seuil d’alerte', 'Dès qu’un produit passe sous son seuil.', 1],
      ['Écart d’inventaire', 'À la validation d’un inventaire avec écart.', 1],
      ['Écart à la réception fournisseur', 'Quantité comptée différente du bon de livraison.', 1],
      ['Écart de caisse', 'Manquant ou excédent à la clôture.', 1],
      ['Client au-delà de son plafond', 'Vente à crédit forcée par le gérant.', 1],
      ['Activité hors horaires', 'Connexion ou mouvement de stock après 23 h.', 1],
      ['Rapport journalier', 'Résumé des ventes, de la caisse et des emballages.', 1],
      ['Vente supérieure à 500 000 FCFA', 'Pour suivre les grosses commandes.', 0]
    ];
    $('#p-alertes').innerHTML = ALERTES.map(function (a) {
      return '<label class="opt"><input type="checkbox"' + (a[2] ? ' checked' : '') + '><span><b>' + a[0] + '</b><small>' + a[1] + '</small></span></label>';
    }).join('');

    document.querySelectorAll('[data-tab]').forEach(function (b) {
      b.addEventListener('click', function () {
        document.querySelectorAll('[data-tab]').forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
        document.querySelectorAll('[data-panel]').forEach(function (p) { p.hidden = p.getAttribute('data-panel') !== b.getAttribute('data-tab'); });
      });
    });
    $('#save').addEventListener('click', function () { toast('Paramètres enregistrés.'); });
  }

  /* ---------- Démarrage ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    renderNav();
    var p = document.body.getAttribute('data-page');
    ({ dash: initDash, stocks: initStocks, vente: initVente, appro: initAppro, clients: initClients, caisse: initCaisse, inventaire: initInventaire, rapports: initRapports, parametres: initParametres }[p] || function () {})();
    document.querySelectorAll('[data-toast]').forEach(function (b) {
      b.addEventListener('click', function (e) { e.preventDefault(); toast(b.getAttribute('data-toast')); });
    });
    document.querySelectorAll('[data-ico]').forEach(function (s) { s.outerHTML = ico(s.getAttribute('data-ico')); });
  });
})();
