/* DépôtPro — pages reprises de template/ : accueil, produits, clients, caisse, rapports,
   paramètres et connexion. Chaque page est choisie par <body data-page="…">. */
(function () {
  'use strict';
  var DP = window.DP, $ = DP.$, $$ = DP.$$, ico = DP.ico, esc = DP.esc, fcfa = DP.fcfa;
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function vides(p) { return p.consigne ? Math.round(p.stock / 4) : null; }
  function low(p) { return p.stock < p.seuil; }
  function kpi(label, icon, tone, val, note, href) {
    var tag = href ? 'a' : 'div';
    return '<' + tag + ' class="kpi"' + (href ? ' href="' + href + '"' : '') + '><span class="lbl"><span class="kpi-i ' + tone + '">' + ico(icon) + '</span>' + label + '</span>' +
      '<span class="val">' + val + '</span>' + (note ? '<span class="note">' + note + '</span>' : '') + '</' + tag + '>';
  }
  function money(n) { return fcfa(n).replace(/\s*FCFA$/, '') + ' <small>FCFA</small>'; }
  /* Barres verticales, une seule série : valeur au survol (infobulle) et écrite sous la barre active. */
  function bars(host, data, fmt) {
    var max = Math.max.apply(null, data.map(function (d) { return d[1]; })) || 1;
    host.innerHTML = '<div class="bars" role="img" aria-label="' + esc(data.map(function (d) { return d[0] + ' : ' + fmt(d[1]); }).join(', ')) + '">' +
      data.map(function (d, i) {
        return '<div class="bar' + (i === data.length - 1 ? ' last' : '') + '" tabindex="0" data-tip="' + esc(d[0] + ' · ' + fmt(d[1])) + '">' +
          '<span class="bv">' + fmt(d[1]) + '</span><i style="height:' + Math.max(3, Math.round(d[1] / max * 100)) + '%"></i><span class="bl">' + esc(d[0]) + '</span></div>';
      }).join('') + '</div>';
  }
  /* Barres horizontales (parts) : libellé, barre, valeur. */
  function hbars(rows) {
    var max = Math.max.apply(null, rows.map(function (r) { return r[1]; })) || 1;
    return '<div class="hbars">' + rows.map(function (r) {
      return '<div class="hb"><span class="hb-l">' + esc(r[0]) + '</span><span class="hb-t"><i style="width:' + Math.max(2, Math.round(r[1] / max * 100)) + '%"></i></span><b>' + r[2] + '</b></div>';
    }).join('') + '</div>';
  }
  function table(head, body, foot) {
    return '<div class="tbl-scroll"><table><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody>' + (foot || '') + '</table></div>';
  }
  function badge(t, c) { return '<span class="badge ' + c + '">' + t + '</span>'; }
  function tabs(host, list, cur, onPick) {
    host.innerHTML = list.map(function (t) {
      return '<button type="button" class="tab' + (t[0] === cur ? ' on' : '') + '" role="tab" aria-selected="' + (t[0] === cur) + '" data-tab="' + t[0] + '">' + t[1] + '</button>';
    }).join('');
    host.onclick = function (e) { var b = e.target.closest('[data-tab]'); if (b) onPick(b.getAttribute('data-tab')); };
  }
  var ventesOk = function () { return DP.VENTES.filter(function (v) { return v.statut !== 'annulee'; }); };
  function sum(l, f) { return l.reduce(function (a, x) { return a + f(x); }, 0); }
  var JOURS = [['Ven.', 1180000], ['Sam.', 1642000], ['Dim.', 905000], ['Lun.', 1098000], ['Mar.', 1215000], ['Mer.', 1346000]];

  /* ======================================================================
     ACCUEIL (gérant)
     ====================================================================== */
  function accueil() {
    var r = DP.role(), v = ventesOk(), aValider = DP.ACHATS.filter(function (a) { return a.statut === 'a_valider'; });
    var invs = DP.INVENTAIRES.filter(function (i) { return i.statut === 'a_valider'; });
    var bas = DP.PRODUITS.filter(low), cli = DP.CLIENTS.filter(function (c) { return !c.comptoir; });
    var horsPlafond = cli.filter(function (c) { return c.dette > c.plafond; });
    $('#hello').textContent = 'Bonjour ' + DP.ROLES[r].nom.split(' ')[0];
    $('#sub').textContent = DP.SITE.nom + ' · ' + new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    $('#kpis').innerHTML =
      kpi('Ventes du jour', 'cart', 't-green', money(sum(v, function (x) { return x.mt; })), v.length + ' ventes · ' + sum(v, function (x) { return x.casiers; }) + ' casiers', 'ventes.html') +
      kpi('Casiers pleins', 'crate', 't-blue', DP.PRODUITS.reduce(function (a, p) { return a + p.stock; }, 0).toLocaleString('fr-FR').replace(/ /g, ' '),
        'Valeur d\'achat : ' + fcfa(sum(DP.PRODUITS, function (p) { return p.stock * p.achat; })), 'produits.html') +
      kpi('Les clients doivent', 'users', 't-amber', money(sum(cli, function (c) { return c.dette; })), horsPlafond.length + ' client(s) au-delà du plafond', 'clients.html') +
      kpi('Vous devez aux fournisseurs', 'factory', 't-red', money(sum(DP.FOURNISSEURS, function (f) { return f.dette; })), 'À régler à la prochaine livraison');

    var todo = [];
    if (aValider.length) todo.push(['truck', 't-blue', aValider.length + ' achat(s) à valider', 'Comptés par le magasinier, le stock bougera à la validation.', 'achats.html']);
    if (invs.length) todo.push(['scale', 't-amber', invs.length + ' inventaire(s) à valider', 'Écarts à expliquer avant de mettre le stock à jour.', 'inventaire.html']);
    bas.forEach(function (p) { todo.push(['alert', 't-red', p.nom + ' ' + p.fmt.split(' · ')[0] + ' : stock bas', p.stock + ' casiers pour un seuil de ' + p.seuil + '.', 'produits.html?f=bas']); });
    horsPlafond.forEach(function (c) { todo.push(['users', 't-amber', c.nom + ' : plafond dépassé', 'Doit ' + fcfa(c.dette) + ' pour un plafond de ' + fcfa(c.plafond) + '.', 'clients.html']); });
    $('#todo').innerHTML = todo.length ? todo.map(function (t) {
      return '<a class="alert-i" href="' + t[4] + '"><span class="kpi-i ' + t[1] + '">' + ico(t[0]) + '</span><span><b>' + esc(t[2]) + '</b><span>' + esc(t[3]) + '</span></span>' + ico('chev') + '</a>';
    }).join('') : '<p class="nores">Rien à traiter pour le moment.</p>';

    bars($('#chart'), JOURS.concat([['Auj.', sum(v, function (x) { return x.mt; })]]), function (n) { return (n / 1e6).toFixed(2).replace('.', ',') + ' M'; });
    $('#last').innerHTML = table('<th>Ticket</th><th>Client</th><th>Paiement</th><th class="num">Montant</th>',
      DP.VENTES.slice(0, 5).map(function (x) {
        return '<tr><td><span class="main-t">' + x.num + '</span><span class="sub-t">' + x.h + ' · ' + esc(x.par) + '</span></td><td>' + esc(x.client) + '</td><td>' + esc(x.pay) + '</td>' +
          '<td class="num"' + (x.statut === 'annulee' ? ' style="text-decoration:line-through;color:var(--muted)"' : '') + '><b>' + fcfa(x.mt) + '</b></td></tr>';
      }).join(''));
  }

  /* ======================================================================
     PRODUITS : stock plein, vides, seuils, prix (gérant) ; catalogue seul (magasinier)
     Le magasinier ne voit pas les quantités : il compte à l'aveugle (inventaire, achats).
     ====================================================================== */
  function produits() {
    var r = DP.role(), boss = r === 'manager';
    var f0 = (location.search.match(/[?&]f=(\w+)/) || [])[1];
    var st = { f: f0 === 'bas' ? 'bas' : 'tous', q: '', cat: '', tab: 'stock' };
    $('#sub').textContent = boss ? 'Stock plein et casiers vides de ' + DP.SITE.nom : 'Catalogue de ' + DP.SITE.nom;
    $('#new').hidden = !boss;
    var cats = []; DP.PRODUITS.forEach(function (p) { if (cats.indexOf(p.cat) < 0) cats.push(p.cat); });
    $('#f-cat').innerHTML = '<option value="">Toutes les catégories</option>' + cats.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('');
    if (!boss) { $('#stats').hidden = true; $('#tabs').hidden = true; $('#blind').hidden = false; }

    function list() {
      var q = norm(st.q);
      return DP.PRODUITS.filter(function (p) {
        return (st.f === 'tous' || (st.f === 'bas' && low(p) && p.stock > 0) || (st.f === 'rupture' && p.stock === 0) || (st.f === 'ok' && !low(p))) &&
          (!st.cat || p.cat === st.cat) && (!q || norm(p.nom + ' ' + p.fmt + ' ' + p.cat).indexOf(q) >= 0);
      });
    }
    function renderStats() {
      var g = [['tous', 'Tous', DP.PRODUITS], ['ok', 'Stock suffisant', DP.PRODUITS.filter(function (p) { return !low(p); })],
        ['bas', 'Stock bas', DP.PRODUITS.filter(function (p) { return low(p) && p.stock > 0; })], ['rupture', 'Rupture', DP.PRODUITS.filter(function (p) { return p.stock === 0; })]];
      $('#stats').innerHTML = g.map(function (x) {
        return '<button type="button" class="stat' + (st.f === x[0] ? ' on' : '') + '" data-f="' + x[0] + '" aria-pressed="' + (st.f === x[0]) + '"><span class="l">' + x[1] + '<span class="n">' + x[2].length + '</span></span>' +
          '<span class="v">' + sum(x[2], function (p) { return p.stock; }) + ' <small>casiers</small></span></button>';
      }).join('');
    }
    function status(p) { return p.stock === 0 ? badge('Rupture', 't-red') : low(p) ? badge('Stock bas', 't-amber') : badge('Suffisant', 't-green'); }
    function renderTable() {
      var l = list();
      if (st.tab === 'mvt') { renderMvts(); return; }
      var head = boss
        ? '<th>Produit</th><th>Catégorie</th><th class="num">Pleins</th><th class="num">Vides</th><th class="num">Seuil</th><th class="num">Prix d\'achat</th><th class="num">Prix de vente</th><th>Statut</th>'
        : '<th>Produit</th><th>Catégorie</th><th>Format</th><th>Casier consigné</th>';
      var body = l.map(function (p) {
        var name = '<td><span class="main-t">' + esc(p.nom) + '</span><span class="sub-t">' + esc(p.fmt) + '</span></td>';
        return boss
          ? '<tr class="click" tabindex="0" data-id="' + p.id + '">' + name + '<td>' + esc(p.cat) + '</td><td class="num"><b>' + p.stock + '</b></td><td class="num">' + (vides(p) == null ? '—' : vides(p)) + '</td>' +
            '<td class="num">' + p.seuil + '</td><td class="num">' + fcfa(p.achat) + '</td><td class="num">' + fcfa(p.prix) + '</td><td>' + status(p) + '</td></tr>'
          : '<tr>' + name + '<td>' + esc(p.cat) + '</td><td>' + esc(p.fmt.split(' · ')[1] || '') + '</td><td>' + (p.consigne ? 'Oui' : 'Non') + '</td></tr>';
      }).join('');
      var foot = boss && l.length ? '<tfoot><tr><td colspan="2">' + l.length + ' produit(s)</td><td class="num">' + sum(l, function (p) { return p.stock; }) + '</td><td class="num">' +
        sum(l, function (p) { return vides(p) || 0; }) + '</td><td colspan="4">Valeur d\'achat : ' + fcfa(sum(l, function (p) { return p.stock * p.achat; })) + '</td></tr></tfoot>' : '';
      $('#tbl').innerHTML = l.length ? table(head, body, foot) : '<p class="nores">Aucun produit ne correspond.</p>';
    }
    var MV = [['Aujourd\'hui 18:42', 'Vente', 'C1-000231 · Maquis Le Palmier', 'cst65', -10, 4, 'Arnaud K.'],
      ['Aujourd\'hui 17:58', 'Vente', 'C2-000118 · Bar La Détente', 'bft65', -12, 12, 'Sandra H.'],
      ['Aujourd\'hui 09:10', 'Achat', 'A-000061 · Brasserie du Littoral', 'bft65', 200, -200, 'Koffi A.'],
      ['Aujourd\'hui 07:40', 'Inventaire', 'I-000011 · Casse', 'bnn65', -2, -1, 'Koffi A.'],
      ['Hier 19:02', 'Casse', 'Casier tombé au déchargement', 'gns33', -1, 0, 'Grâce D.'],
      ['Hier 16:10', 'Retour de vides', 'Maquis Le Bon Coin', 'cst65', 0, 18, 'Sandra H.']];
    function renderMvts() {
      var q = norm(st.q);
      var l = MV.filter(function (m) { var p = DP.prod(m[3]); return (!st.cat || p.cat === st.cat) && (!q || norm(p.nom + ' ' + m[2]).indexOf(q) >= 0); });
      function d(n) { return n === 0 ? '—' : '<b style="color:var(--' + (n > 0 ? 'green' : 'red') + ')">' + (n > 0 ? '+' : '−') + Math.abs(n) + '</b>'; }
      $('#tbl').innerHTML = l.length ? table('<th>Date</th><th>Type</th><th>Libellé</th><th>Produit</th><th class="num">Pleins</th><th class="num">Vides</th><th>Par</th>',
        l.map(function (m) { var p = DP.prod(m[3]); return '<tr><td>' + m[0] + '</td><td>' + m[1] + '</td><td>' + esc(m[2]) + '</td><td>' + esc(p.nom + ' ' + p.fmt.split(' · ')[0]) + '</td><td class="num">' + d(m[4]) + '</td><td class="num">' + d(m[5]) + '</td><td>' + esc(m[6]) + '</td></tr>'; }).join(''))
        : '<p class="nores">Aucun mouvement ne correspond.</p>';
    }
    function detail(p) {
      var d = DP.openDrawer(p.nom + ' · ' + p.fmt.split(' · ')[0],
        '<div class="rows"><div class="row"><span>Format</span><b>' + esc(p.fmt) + '</b></div><div class="row"><span>Catégorie</span><b>' + esc(p.cat) + '</b></div>' +
        '<div class="row"><span>Casiers pleins</span><b>' + p.stock + '</b></div><div class="row"><span>Casiers vides</span><b>' + (vides(p) == null ? 'Non consigné' : vides(p)) + '</b></div></div>' +
        '<div class="grid2"><div class="field"><label for="d-pa">Prix d\'achat</label><input class="input" id="d-pa" inputmode="numeric" value="' + p.achat + '"></div>' +
        '<div class="field"><label for="d-pv">Prix de vente</label><input class="input" id="d-pv" inputmode="numeric" value="' + p.prix + '"></div></div>' +
        '<div class="field"><label for="d-se">Seuil d\'alerte (casiers)</label><input class="input" id="d-se" inputmode="numeric" value="' + p.seuil + '"><span class="hint">Une alerte part quand le stock passe sous ce nombre.</span></div>' +
        '<div class="banner info">' + ico('info') + '<span>Les nouveaux prix s\'appliquent aux prochaines ventes et aux prochains achats de ce site.</span></div>',
        '<button type="button" class="btn" data-close>Annuler</button><button type="button" class="btn pri" id="d-ok">' + ico('check') + 'Enregistrer</button>');
      $('#d-ok', d).addEventListener('click', function () {
        var pa = parseInt($('#d-pa', d).value, 10), pv = parseInt($('#d-pv', d).value, 10), se = parseInt($('#d-se', d).value, 10);
        if (!(pa > 0) || !(pv > 0) || !(se >= 0)) { DP.toast('Prix et seuil : des nombres positifs.'); return; }
        p.achat = pa; p.prix = pv; p.seuil = se; DP.closeDrawer(); renderStats(); renderTable(); DP.toast(p.nom + ' mis à jour.');
      });
    }
    renderStats(); renderTable();
    var TB = [['stock', 'État du stock'], ['mvt', 'Mouvements']];
    function pickTab(t) { st.tab = t; tabs($('#tabs'), TB, t, pickTab); $('#stats').hidden = t === 'mvt' || !boss; renderTable(); }
    if (boss) tabs($('#tabs'), TB, st.tab, pickTab);
    $('#stats').addEventListener('click', function (e) { var b = e.target.closest('[data-f]'); if (b) { st.f = b.getAttribute('data-f'); renderStats(); renderTable(); } });
    $('#q').addEventListener('input', function () { st.q = this.value; renderTable(); });
    $('#f-cat').addEventListener('change', function () { st.cat = this.value; renderTable(); });
    $('#tbl').addEventListener('click', function (e) { var tr = e.target.closest('[data-id]'); if (tr) detail(DP.prod(tr.getAttribute('data-id'))); });
    $('#tbl').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches('[data-id]')) e.target.click(); });
    $('#new').addEventListener('click', function () {
      DP.S.newProduct('', function (p) { renderStats(); renderTable(); DP.toast(p.nom + ' ajouté au catalogue de ' + DP.SITE.nom + '.'); });
    });
  }

  /* ======================================================================
     CLIENTS : ce que chacun doit, plafond, encaissement d'un paiement
     ====================================================================== */
  function clients() {
    var r = DP.role(), boss = r === 'manager', st = { f: 'tous', q: '' };
    var all = DP.CLIENTS.filter(function (c) { return !c.comptoir; });
    function state(c) { return c.dette > c.plafond ? ['Plafond dépassé', 't-red'] : c.dette > c.plafond * 0.8 ? ['Proche du plafond', 't-amber'] : c.dette ? ['À jour', 't-green'] : ['Ne doit rien', 't-grey']; }
    function renderStats() {
      var g = [['tous', 'Tous', all], ['doivent', 'Doivent', all.filter(function (c) { return c.dette > 0; })], ['plafond', 'Plafond dépassé', all.filter(function (c) { return c.dette > c.plafond; })]];
      $('#stats').innerHTML = g.map(function (x) {
        return '<button type="button" class="stat' + (st.f === x[0] ? ' on' : '') + '" data-f="' + x[0] + '" aria-pressed="' + (st.f === x[0]) + '"><span class="l">' + x[1] + '<span class="n">' + x[2].length + '</span></span>' +
          '<span class="v">' + fcfa(sum(x[2], function (c) { return c.dette; })) + '</span></button>';
      }).join('');
    }
    function renderTable() {
      var q = norm(st.q);
      var l = all.filter(function (c) { return (st.f === 'tous' || (st.f === 'doivent' && c.dette > 0) || (st.f === 'plafond' && c.dette > c.plafond)) && (!q || norm(c.nom + ' ' + c.quartier + ' ' + c.tel).indexOf(q) >= 0); });
      $('#tbl').innerHTML = l.length ? table('<th>Client</th><th>Quartier</th><th class="num">Doit</th><th>Plafond utilisé</th><th>État</th>',
        l.map(function (c) {
          var pc = c.plafond ? Math.round(c.dette / c.plafond * 100) : 0, s = state(c);
          return '<tr class="click" tabindex="0" data-id="' + c.id + '"><td><span class="main-t">' + esc(c.nom) + '</span><span class="sub-t">' + esc(c.type + ' · ' + c.tel) + '</span></td><td>' + esc(c.quartier) + '</td>' +
            '<td class="num"><b>' + fcfa(c.dette) + '</b></td><td><span class="gauge' + (pc > 100 ? ' over' : pc > 80 ? ' warn' : '') + '"><i style="width:' + Math.min(100, pc) + '%"></i></span><span class="sub-t">' + pc + ' % de ' + fcfa(c.plafond) + '</span></td>' +
            '<td>' + badge(s[0], s[1]) + '</td></tr>';
        }).join('')) : '<p class="nores">Aucun client ne correspond.</p>';
    }
    function detail(c) {
      var d = DP.openDrawer(c.nom,
        '<div class="rows"><div class="row"><span>Type</span><b>' + esc(c.type) + '</b></div><div class="row"><span>Téléphone</span><b>' + esc(c.tel) + '</b></div>' +
        '<div class="row"><span>Quartier</span><b>' + esc(c.quartier) + '</b></div><div class="row"><span>Plafond de crédit</span><b>' + fcfa(c.plafond) + '</b></div>' +
        '<div class="row total"><span>Doit</span><b>' + fcfa(c.dette) + '</b></div></div>' +
        (c.dette ? '<div class="box"><div class="box-t"><b>Encaisser un paiement</b></div>' +
          '<div class="grid2"><div class="field"><label for="d-mt">Montant reçu</label><input class="input" id="d-mt" inputmode="numeric" placeholder="FCFA"></div>' +
          '<div class="field"><label for="d-mo">Mode</label><select class="input" id="d-mo"><option>Espèces</option><option>MTN MoMo</option><option>Moov Money</option></select></div></div>' +
          '<button type="button" class="btn" id="d-all">Tout ce qu\'il doit : ' + fcfa(c.dette) + '</button></div>' : '') +
        (boss ? '<div class="field"><label for="d-pl">Plafond de crédit (FCFA)</label><input class="input" id="d-pl" inputmode="numeric" value="' + c.plafond + '"><span class="hint">Seul le gérant peut le changer.</span></div>' : ''),
        '<button type="button" class="btn" data-soon="Relancer par WhatsApp">' + ico('send') + 'Relancer</button><button type="button" class="btn pri" id="d-ok">' + ico('check') + 'Enregistrer</button>');
      var all2 = $('#d-all', d); if (all2) all2.addEventListener('click', function () { $('#d-mt', d).value = c.dette; });
      $('#d-ok', d).addEventListener('click', function () {
        var mt = $('#d-mt', d) ? parseInt($('#d-mt', d).value.replace(/\D/g, ''), 10) || 0 : 0;
        if (mt > c.dette) { DP.toast('Le montant dépasse ce que le client doit (' + fcfa(c.dette) + ').'); return; }
        var msg = [];
        if (mt) { c.dette -= mt; msg.push(fcfa(mt) + ' encaissés (' + $('#d-mo', d).value + ')'); }
        if (boss) { var pl = parseInt($('#d-pl', d).value.replace(/\D/g, ''), 10); if (pl >= 0 && pl !== c.plafond) { c.plafond = pl; msg.push('plafond : ' + fcfa(pl)); } }
        DP.closeDrawer(); renderStats(); renderTable(); DP.toast(msg.length ? c.nom + ' : ' + msg.join(', ') + '.' : 'Rien à enregistrer.');
      });
    }
    $('#sub').textContent = 'Ce que doit chaque maquis, bar ou boutique de ' + DP.SITE.nom;
    renderStats(); renderTable();
    $('#stats').addEventListener('click', function (e) { var b = e.target.closest('[data-f]'); if (b) { st.f = b.getAttribute('data-f'); renderStats(); renderTable(); } });
    $('#q').addEventListener('input', function () { st.q = this.value; renderTable(); });
    $('#tbl').addEventListener('click', function (e) { var tr = e.target.closest('[data-id]'); if (tr) detail(all.filter(function (c) { return String(c.id) === tr.getAttribute('data-id'); })[0]); });
    $('#tbl').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches('[data-id]')) e.target.click(); });
    $('#new').addEventListener('click', function () {
      var d = DP.openDrawer('Nouveau client',
        '<div class="field"><label for="n-nom">Nom *</label><input class="input" id="n-nom" placeholder="Ex. Maquis La Paillote"></div>' +
        '<div class="field"><label for="n-tel">Téléphone *</label><input class="input" id="n-tel" inputmode="tel" placeholder="+229 01 …"></div>' +
        '<div class="grid2"><div class="field"><label for="n-type">Type</label><select class="input" id="n-type"><option>Maquis</option><option>Bar</option><option>Buvette</option><option>Boutique</option><option>Hôtel</option></select></div>' +
        '<div class="field"><label for="n-q">Quartier</label><input class="input" id="n-q"></div></div>' +
        (boss ? '<div class="field"><label for="n-pl">Plafond de crédit (FCFA)</label><input class="input" id="n-pl" inputmode="numeric" value="0"></div>'
          : '<div class="banner info">' + ico('info') + '<span>Un client créé par le caissier n\'a pas de crédit : le gérant fixera son plafond.</span></div>'),
        '<button type="button" class="btn" data-close>Annuler</button><button type="button" class="btn pri" id="n-ok">' + ico('check') + 'Créer</button>');
      $('#n-ok', d).addEventListener('click', function () {
        var nom = $('#n-nom', d).value.trim(), tel = $('#n-tel', d).value.trim();
        if (!nom || !tel) { DP.toast('Le nom et le téléphone sont obligatoires.'); return; }
        if (DP.CLIENTS.some(function (c) { return c.tel.replace(/\D/g, '') === tel.replace(/\D/g, ''); })) { DP.toast('Ce numéro est déjà enregistré pour un autre client.'); return; }
        var c = { id: Date.now(), nom: nom, tel: tel, type: $('#n-type', d).value, quartier: $('#n-q', d).value.trim(), dette: 0, plafond: boss ? parseInt($('#n-pl', d).value, 10) || 0 : 0 };
        DP.CLIENTS.push(c); all.push(c); DP.closeDrawer(); renderStats(); renderTable(); DP.toast(nom + ' ajouté.');
      });
    });
  }

  /* ======================================================================
     CAISSE : clôture (caissier) ; toutes les caisses du site (gérant)
     ====================================================================== */
  var FOND = 50000;
  function parMode(list) {
    var t = { 'Espèces': 0, 'MTN MoMo': 0, 'Moov Money': 0, 'Crédit': 0 };
    list.forEach(function (v) {
      var p = v.pay.replace('Moov', 'Moov Money').replace('Moov Money Money', 'Moov Money').replace('crédit', 'Crédit').split(' + ');
      p.forEach(function (m) { t[m] = (t[m] || 0) + v.mt / p.length; });
    });
    return t;
  }
  function caisse() {
    var r = DP.role();
    if (r === 'manager') return caisses();
    var me = DP.ROLES.seller.nom, mine = ventesOk().filter(function (v) { return v.par === me; }), t = parMode(mine);
    var att = FOND + t['Espèces'], st = { compte: '', just: '' };
    $('#title').textContent = 'Ma caisse';
    $('#sub').textContent = 'Caisse 1 · ' + me + ' · ouverte à 07:02';
    function render() {
      var c = parseInt(String(st.compte).replace(/\D/g, ''), 10), has = !isNaN(c), ec = has ? c - att : 0, np = DP.S.attente().length;
      $('#main').innerHTML =
        (np ? '<div class="banner warn">' + ico('pause') + '<span><b>' + np + ' panier(s) en attente</b> sur cet appareil. À la clôture, ils sont supprimés et le gérant en est informé.</span><a class="btn sm" href="nouvelle-vente.html">Les voir</a></div>' : '') +
        '<div class="kpis">' + kpi('Espèces attendues', 'wallet', 't-green', money(att), 'Fond de caisse de ' + fcfa(FOND) + ' compris') +
        kpi('MTN MoMo', 'phone', 't-amber', money(t['MTN MoMo']), 'Rapproché avec l\'opérateur') +
        kpi('Moov Money', 'phone', 't-blue', money(t['Moov Money']), 'Rapproché avec l\'opérateur') +
        kpi('À crédit', 'users', 't-red', money(t['Crédit']), 'Ajouté au compte des clients') + '</div>' +
        '<div class="split"><section class="card"><h2>Compter les espèces</h2><p class="sub">Comptez les billets et les pièces du tiroir, puis saisissez le total.</p>' +
        '<div class="field"><label for="compte">Espèces comptées (FCFA)</label><span class="amt-wrap"><input class="input amt big" id="compte" inputmode="numeric" autocomplete="off" value="' + esc(st.compte) + '" placeholder="—">' +
        (st.compte ? '<button type="button" class="clr" data-clr aria-label="Effacer" title="Effacer">' + ico('x') + '</button>' : '') + '</span></div>' +
        (has ? '<div class="change' + (ec ? ' neg' : '') + '"><span>' + (ec === 0 ? 'Compte juste' : ec < 0 ? 'Il manque' : 'Il y a en trop') + '</span><b>' + fcfa(Math.abs(ec)) + '</b></div>' : '') +
        (has && ec ? '<div class="field" style="margin-top:12px"><label for="just">Explication de l\'écart *</label><input class="input" id="just" value="' + esc(st.just) + '" placeholder="Ex. monnaie rendue en trop"></div>' : '') +
        '<button type="button" class="btn pri big" id="close" style="margin-top:16px"' + (has && (!ec || st.just.trim().length >= 5) ? '' : ' disabled') + '>' + ico('lock') + 'Clôturer ma caisse</button></section>' +
        '<section class="card"><h2>Ma journée</h2><p class="sub">Ventes de ' + esc(me) + ' aujourd\'hui</p><div class="rows">' +
        '<div class="row"><span>Ventes</span><b>' + mine.length + '</b></div><div class="row"><span>Casiers vendus</span><b>' + sum(mine, function (v) { return v.casiers; }) + '</b></div>' +
        '<div class="row"><span>Espèces encaissées</span><b>' + fcfa(t['Espèces']) + '</b></div><div class="row"><span>Mobile money</span><b>' + fcfa(t['MTN MoMo'] + t['Moov Money']) + '</b></div>' +
        '<div class="row"><span>À crédit</span><b>' + fcfa(t['Crédit']) + '</b></div><div class="row total"><span>Total vendu</span><b>' + fcfa(sum(mine, function (v) { return v.mt; })) + '</b></div></div>' +
        '<a class="btn block" href="ventes.html" style="margin-top:12px">Voir mes ventes</a></section></div>';
    }
    function done() {
      var c = parseInt(st.compte.replace(/\D/g, ''), 10);
      DP.S.attente().forEach(function (e) { DP.S.logAttente({ type: 'cloture', by: me, label: e.label, n: e.n, total: e.total, why: 'Supprimé à la clôture de caisse' }); });
      DP.S.setAttente([]);
      $('#main').innerHTML = '<div class="done"><div class="ok">' + ico('check') + '</div><h2>Caisse clôturée</h2><p>Espèces comptées : <b>' + fcfa(c) + '</b>' +
        (c !== att ? ' · écart de ' + fcfa(c - att) + ' signalé au gérant' : ' · compte juste') + '.</p><p>Le résumé de la journée est envoyé au gérant.</p>' +
        '<div class="acts"><button type="button" class="btn big" data-soon="Imprimer le résumé">' + ico('print') + 'Imprimer le résumé</button><a class="btn pri big" href="ventes.html">' + ico('back') + 'Retour aux ventes</a></div></div>';
    }
    render();
    document.addEventListener('input', function (e) {
      if (e.target.id === 'compte') { var pos = e.target.selectionStart, n0 = e.target.value.length; var n = e.target.value.replace(/\D/g, ''); st.compte = n ? fcfa(+n).replace(/\s*FCFA$/, '') : ''; render(); var f = $('#compte'); f.focus(); var p2 = Math.max(0, pos + f.value.length - n0); try { f.setSelectionRange(p2, p2); } catch (x) { /* rien */ } }
      else if (e.target.id === 'just') { st.just = e.target.value; $('#close').disabled = st.just.trim().length < 5; }
    });
    document.addEventListener('click', function (e) {
      if (e.target.closest('[data-clr]')) { st.compte = ''; st.just = ''; render(); $('#compte').focus(); }
      else if (e.target.closest('#close') && !e.target.closest('#close').disabled) { DP.setCash(false); done(); window.scrollTo(0, 0); }
    });
  }
  function caisses() {
    var SESS = [
      { n: 'Caisse 1', par: 'Arnaud K.', ouv: '07:02', clo: '', att: 0, cpt: null },
      { n: 'Caisse 2', par: 'Sandra H.', ouv: '07:15', clo: '17:30', att: 0, cpt: -2500 },
      { n: 'Comptoir gérant', par: 'Koffi A.', ouv: '08:00', clo: '', att: 0, cpt: null }];
    SESS.forEach(function (s) { var t = parMode(ventesOk().filter(function (v) { return v.par === s.par; })); s.t = t; s.att = FOND + t['Espèces']; });
    $('#title').textContent = 'Caisses';
    $('#sub').textContent = 'Caisses du jour · ' + DP.SITE.nom;
    var tot = { e: sum(SESS, function (s) { return s.t['Espèces']; }), m: sum(SESS, function (s) { return s.t['MTN MoMo'] + s.t['Moov Money']; }), c: sum(SESS, function (s) { return s.t['Crédit']; }) };
    $('#main').innerHTML = '<div class="kpis">' + kpi('Espèces encaissées', 'wallet', 't-green', money(tot.e), 'Hors fonds de caisse') +
      kpi('Mobile money', 'phone', 't-blue', money(tot.m), 'MTN MoMo et Moov Money') + kpi('À crédit', 'users', 't-amber', money(tot.c), 'Ajouté aux comptes clients') +
      kpi('Écarts de caisse', 'alert', 't-red', money(sum(SESS, function (s) { return s.cpt || 0; })), '1 caisse clôturée avec écart') + '</div>' +
      '<div class="tbl" id="tbl">' + table('<th>Caisse</th><th>Ouverte</th><th>État</th><th class="num">Espèces attendues</th><th class="num">Mobile money</th><th class="num">À crédit</th><th class="num">Écart</th>',
        SESS.map(function (s, i) {
          return '<tr class="click" tabindex="0" data-i="' + i + '"><td><span class="main-t">' + s.n + '</span><span class="sub-t">' + esc(s.par) + '</span></td><td>' + s.ouv + '</td>' +
            '<td>' + (s.clo ? badge('Clôturée à ' + s.clo, 't-grey') : badge('Ouverte', 't-green')) + '</td><td class="num">' + fcfa(s.att) + '</td><td class="num">' + fcfa(s.t['MTN MoMo'] + s.t['Moov Money']) + '</td>' +
            '<td class="num">' + fcfa(s.t['Crédit']) + '</td><td class="num">' + (s.cpt == null ? '—' : s.cpt ? '<b style="color:var(--red)">' + fcfa(s.cpt) + '</b>' : 'Juste') + '</td></tr>';
        }).join('')) + '</div>';
    /* Paniers mis en attente, repris ou supprimés sans vente (journal tenu par la caisse) */
    (function () {
      var j = DP.S.journal(), TY = { attente: ['Mis en attente', 't-amber'], reprise: ['Repris', 't-green'], supprime: ['Supprimé sans vente', 't-red'], cloture: ['Supprimé à la clôture', 't-red'] };
      function hh(iso) { var d = new Date(iso); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
      var bad = j.filter(function (e) { return e.type === 'supprime' || e.type === 'cloture'; });
      $('#main').insertAdjacentHTML('beforeend', '<section class="card" style="margin-top:14px"><div class="card-h"><div><h2>Paniers mis de côté</h2><p class="sub">Paniers mis en attente par les caissiers aujourd\'hui</p></div>' +
        (bad.length ? '<span class="badge t-red">' + bad.length + ' supprimé(s) sans vente · ' + fcfa(sum(bad, function (e) { return e.total; })) + '</span>' : '<span class="badge t-green">Aucun panier supprimé</span>') + '</div>' +
        '<div class="tbl"><div class="tbl-scroll"><table><thead><tr><th>Heure</th><th>Caissier</th><th>Panier</th><th class="num">Casiers</th><th class="num">Montant</th><th>Événement</th></tr></thead><tbody>' +
        (j.length ? j.slice(0, 12).map(function (e) {
          var t = TY[e.type] || [e.type, 't-grey'];
          return '<tr><td>' + hh(e.at) + '</td><td>' + esc(e.by) + '</td><td>' + esc(e.label) + '</td><td class="num">' + e.n + '</td><td class="num">' + fcfa(e.total) + '</td><td>' + badge(t[0], t[1]) + '</td></tr>';
        }).join('') : '<tr><td colspan="6" class="nores">Rien à signaler.</td></tr>') + '</tbody></table></div></div>' +
        '<p class="hint" style="margin:10px 0 0;font-size:12.5px;color:var(--muted)">Un panier supprimé sans vente peut cacher une vente encaissée à côté : vérifiez ceux qui reviennent souvent chez le même caissier.</p></section>');
    })();
    $('#tbl').addEventListener('click', function (e) {
      var tr = e.target.closest('[data-i]'); if (!tr) return; var s = SESS[+tr.getAttribute('data-i')];
      DP.openDrawer(s.n + ' · ' + s.par, '<div class="rows"><div class="row"><span>Ouverte à</span><b>' + s.ouv + '</b></div><div class="row"><span>Fond de caisse</span><b>' + fcfa(FOND) + '</b></div>' +
        '<div class="row"><span>Espèces encaissées</span><b>' + fcfa(s.t['Espèces']) + '</b></div><div class="row"><span>MTN MoMo</span><b>' + fcfa(s.t['MTN MoMo']) + '</b></div>' +
        '<div class="row"><span>Moov Money</span><b>' + fcfa(s.t['Moov Money']) + '</b></div><div class="row"><span>À crédit</span><b>' + fcfa(s.t['Crédit']) + '</b></div>' +
        '<div class="row total"><span>Espèces attendues</span><b>' + fcfa(s.att) + '</b></div></div>' +
        (s.cpt ? '<div class="banner err">' + ico('alert') + '<span>Clôturée avec ' + fcfa(Math.abs(s.cpt)) + ' en moins. Explication du caissier : « monnaie rendue en trop à un client ».</span></div>' : '') +
        (!s.clo ? '<div class="banner info">' + ico('info') + '<span>Le caissier clôture sa caisse lui-même en fin de journée.</span></div>' : ''),
        '<button type="button" class="btn" data-soon="Imprimer">' + ico('print') + 'Imprimer</button>');
    });
  }

  /* ======================================================================
     RAPPORTS (gérant) : ventes, marge, paiements, produits, pertes
     ====================================================================== */
  function rapports() {
    var PER = { jour: ['Aujourd\'hui', 1], semaine: ['7 derniers jours', 7], mois: ['Ce mois', 30] }, cur = 'semaine';
    var vendus = { bft65: 46, cst65: 38, bnn65: 22, gns33: 17 };
    function render() {
      var k = PER[cur][1], ca = 0, marge = 0, cas = 0;
      var rows = DP.PRODUITS.map(function (p, i) {
        var q = Math.round((vendus[p.id] || Math.max(2, 14 - i)) * k * (0.85 + (i % 3) * 0.1));
        ca += q * p.prix; marge += q * (p.prix - p.achat); cas += q; return [p, q];
      }).sort(function (a, b) { return b[1] * b[0].prix - a[1] * a[0].prix; });
      var pertes = []; DP.INVENTAIRES.forEach(function (iv) { if (iv.statut === 'ecart' || iv.statut === 'valide') iv.lignes.forEach(function (l) { var e = l.cpt[0] - l.att[0]; if (e) pertes.push([iv, l, e]); }); });
      var perteV = sum(pertes, function (x) { return -x[2] * DP.prod(x[1].id).achat; });
      $('#kpis').innerHTML = kpi('Chiffre d\'affaires', 'cart', 't-green', money(ca), cas + ' casiers vendus') +
        kpi('Marge brute', 'chart', 't-blue', money(marge), Math.round(marge / ca * 100) + ' % du chiffre d\'affaires') +
        kpi('Les clients doivent', 'users', 't-amber', money(sum(DP.CLIENTS, function (c) { return c.dette; })), 'À la fin de la période') +
        kpi('Pertes (casse, écarts)', 'alert', 't-red', money(perteV), pertes.length + ' écart(s) d\'inventaire validés');
      var days = k === 1 ? [['8h', 120000], ['10h', 210000], ['12h', 160000], ['14h', 95000], ['16h', 240000], ['18h', 285000]]
        : k === 7 ? JOURS.concat([['Auj.', 1110000]]) : [['Sem. 1', 7.9e6], ['Sem. 2', 8.4e6], ['Sem. 3', 8.1e6], ['Sem. 4', 9.0e6]];
      bars($('#chart'), days, function (n) { return n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' M' : Math.round(n / 1000) + ' k'; });
      $('#chart-t').textContent = k === 1 ? 'Ventes par heure' : k === 7 ? 'Ventes par jour' : 'Ventes par semaine';
      var pm = [['Espèces', 0.52], ['MTN MoMo', 0.24], ['Moov Money', 0.08], ['À crédit', 0.16]];
      $('#pay').innerHTML = hbars(pm.map(function (m) { return [m[0], m[1], fcfa(Math.round(ca * m[1] / 100) * 100) + ' · ' + Math.round(m[1] * 100) + ' %']; }));
      $('#prod').innerHTML = table('<th>Produit</th><th class="num">Casiers vendus</th><th class="num">Chiffre d\'affaires</th><th class="num">Marge</th><th class="num">Taux</th>',
        rows.map(function (x) { var p = x[0], q = x[1]; return '<tr><td><span class="main-t">' + esc(p.nom) + '</span><span class="sub-t">' + esc(p.fmt.split(' · ')[0] + ' · ' + p.cat) + '</span></td><td class="num">' + q + '</td><td class="num">' + fcfa(q * p.prix) + '</td><td class="num">' + fcfa(q * (p.prix - p.achat)) + '</td><td class="num">' + Math.round((p.prix - p.achat) / p.prix * 100) + ' %</td></tr>'; }).join(''),
        '<tfoot><tr><td>Total</td><td class="num">' + cas + '</td><td class="num">' + fcfa(ca) + '</td><td class="num">' + fcfa(marge) + '</td><td class="num">' + Math.round(marge / ca * 100) + ' %</td></tr></tfoot>');
      $('#pertes').innerHTML = pertes.length ? table('<th>Inventaire</th><th>Produit</th><th class="num">Casiers</th><th class="num">Valeur</th><th>Motif</th><th>Validé par</th>',
        pertes.map(function (x) { var p = DP.prod(x[1].id); return '<tr><td><span class="main-t">' + x[0].num + '</span><span class="sub-t">' + esc(x[0].date) + '</span></td><td>' + esc(p.nom + ' ' + p.fmt.split(' · ')[0]) + '</td><td class="num">' + (x[2] > 0 ? '+' : '−') + Math.abs(x[2]) + '</td><td class="num">' + fcfa(x[2] * p.achat) + '</td><td>' + esc(x[1].motif || '—') + '</td><td>' + esc(x[0].validePar) + '</td></tr>'; }).join(''))
        : '<p class="nores">Aucune perte sur la période.</p>';
    }
    function pick(t) { cur = t; tabs($('#per'), Object.keys(PER).map(function (k) { return [k, PER[k][0]]; }), cur, pick); render(); }
    $('#sub').textContent = 'Ventes, marges et pertes de ' + DP.SITE.nom;
    pick(cur);
  }

  /* ======================================================================
     PARAMÈTRES (gérant) : site, paiements, crédit, alertes
     ====================================================================== */
  function parametres() {
    var T = [['site', 'Site'], ['paiements', 'Paiements'], ['credit', 'Crédit et consigne'], ['alertes', 'Alertes']], cur = 'site';
    function pick(t) {
      cur = t; tabs($('#ptabs'), T, cur, pick);
      $$('[data-panel]').forEach(function (p) { p.hidden = p.getAttribute('data-panel') !== cur; });
    }
    $('#p-nom').value = DP.SITE.nom; $('#p-cons').value = DP.SITE.consigne;
    pick(cur);
    $('#save').addEventListener('click', function () {
      if (!$('#p-nom').value.trim()) { pick('site'); $('#p-nom').focus(); DP.toast('Le nom du site est obligatoire.'); return; }
      DP.SITE.nom = $('#p-nom').value.trim(); DP.toast('Paramètres enregistrés.');
    });
  }

  /* ======================================================================
     CONNEXION : identifiant (téléphone) et mot de passe, puis la première page du profil
     ====================================================================== */
  function connexion() {
    var f = $('#login'), err = $('#err');
    f.addEventListener('input', function () { err.hidden = true; });
    $('#eye').addEventListener('click', function () { var p = $('#pw'), show = p.type === 'password'; p.type = show ? 'text' : 'password'; this.setAttribute('aria-label', show ? 'Masquer le code' : 'Afficher le code'); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!$('#u').value.trim() || !/^\d{4}$/.test($('#pw').value)) { err.hidden = false; return; }
      var b = $('#go'); b.disabled = true; b.textContent = 'Connexion…';
      var dest = { seller: 'ventes.html', storekeeper: 'achats.html', manager: 'accueil.html' }[DP.role()];
      setTimeout(function () { location.href = dest; }, 400);
    });
  }


  /* ---------- Fournisseurs (gérant) : liste, fiche, règlement d'une dette, nouveau fournisseur ---------- */
  function fournisseurs() {
    var all = DP.FOURNISSEURS, st = { f: 'tous', q: '' };
    function renderStats() {
      var g = [['tous', 'Tous', all], ['dus', 'Dû', all.filter(function (f) { return f.dette > 0; })]];
      $('#stats').innerHTML = g.map(function (x) {
        return '<button type="button" class="stat' + (st.f === x[0] ? ' on' : '') + '" data-f="' + x[0] + '" aria-pressed="' + (st.f === x[0]) + '"><span class="l">' + x[1] + '<span class="n">' + x[2].length + '</span></span>' +
          '<span class="v">' + fcfa(sum(x[2], function (f) { return f.dette; })) + '</span></button>';
      }).join('');
    }
    function renderTable() {
      var q = norm(st.q);
      var l = all.filter(function (f) { return (st.f === 'tous' || f.dette > 0) && (!q || norm(f.nom + ' ' + f.tel).indexOf(q) >= 0); });
      $('#tbl').innerHTML = l.length ? table('<th>Fournisseur</th><th>Livraison</th><th class="num">Dû</th><th>État</th>',
        l.map(function (f) {
          return '<tr class="click" tabindex="0" data-id="' + f.id + '"><td><span class="main-t">' + esc(f.nom) + '</span><span class="sub-t">' + esc(f.tel) + '</span></td><td>' + esc(f.jours) + '</td>' +
            '<td class="num"><b>' + fcfa(f.dette) + '</b></td><td>' + (f.dette > 0 ? badge('À payer', 't-amber') : badge('À jour', 't-green')) + '</td></tr>';
        }).join('')) : '<p class="nores">Aucun fournisseur ne correspond.</p>';
    }
    function detail(f) {
      var d = DP.openDrawer(f.nom,
        '<div class="rows"><div class="row total"><span>Dû par ' + esc(DP.SITE.nom) + '</span><b>' + fcfa(f.dette) + '</b></div></div>' +
        '<div class="field"><label for="f-nom">Nom *</label><input class="input" id="f-nom" value="' + esc(f.nom) + '"></div>' +
        '<div class="field"><label for="f-tel">Téléphone</label><input class="input" id="f-tel" inputmode="tel" value="' + esc(f.tel) + '"></div>' +
        '<div class="field"><label for="f-j">Jours de livraison</label><input class="input" id="f-j" value="' + esc(f.jours) + '" placeholder="Ex. lundi et jeudi"></div>' +
        (f.dette ? '<div class="box"><div class="box-t"><b>Régler une dette</b></div>' +
          '<div class="grid2"><div class="field"><label for="d-mt">Montant payé</label><input class="input" id="d-mt" inputmode="numeric" placeholder="FCFA"></div>' +
          '<div class="field"><label for="d-mo">Mode</label><select class="input" id="d-mo"><option>Espèces</option><option>MTN MoMo</option><option>Moov Money</option><option>Virement</option></select></div></div>' +
          '<button type="button" class="btn" id="d-all">Tout ce que je dois : ' + fcfa(f.dette) + '</button></div>' : '') +
        '<div class="banner info">' + ico('info') + '<span>Le fournisseur est commun à tous les sites de la compagnie ; la dette affichée est celle de ce site.</span></div>',
        '<button type="button" class="btn" data-close>Annuler</button><button type="button" class="btn pri" id="d-ok">' + ico('check') + 'Enregistrer</button>');
      var a = $('#d-all', d); if (a) a.addEventListener('click', function () { $('#d-mt', d).value = f.dette; });
      $('#d-ok', d).addEventListener('click', function () {
        var nom = $('#f-nom', d).value.trim();
        if (nom.length < 2) { DP.toast('Le nom est obligatoire.'); return; }
        var mt = $('#d-mt', d) ? parseInt($('#d-mt', d).value.replace(/\D/g, ''), 10) || 0 : 0;
        if (mt > f.dette) { DP.toast('Le montant dépasse ce que vous devez (' + fcfa(f.dette) + ').'); return; }
        f.nom = nom; f.tel = $('#f-tel', d).value.trim(); f.jours = $('#f-j', d).value.trim() || 'Non précisé';
        if (mt) f.dette -= mt;
        DP.closeDrawer(); renderStats(); renderTable();
        DP.toast(nom + (mt ? ' : ' + fcfa(mt) + ' réglés (' + $('#d-mo', d).value + ').' : ' : fiche enregistrée.'));
      });
    }
    $('#sub').textContent = 'Ce que ' + DP.SITE.nom + ' doit à ses fournisseurs';
    renderStats(); renderTable();
    $('#stats').addEventListener('click', function (e) { var b = e.target.closest('[data-f]'); if (b) { st.f = b.getAttribute('data-f'); renderStats(); renderTable(); } });
    $('#q').addEventListener('input', function () { st.q = this.value; renderTable(); });
    $('#tbl').addEventListener('click', function (e) { var tr = e.target.closest('[data-id]'); if (tr) detail(all.filter(function (f) { return String(f.id) === tr.getAttribute('data-id'); })[0]); });
    $('#tbl').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches('[data-id]')) e.target.click(); });
    $('#new').addEventListener('click', function () {
      var d = DP.openDrawer('Nouveau fournisseur',
        '<div class="field"><label for="n-nom">Nom du fournisseur *</label><input class="input" id="n-nom" placeholder="Ex. Brasserie du Littoral"></div>' +
        '<div class="field"><label for="n-tel">Téléphone *</label><input class="input" id="n-tel" inputmode="tel" placeholder="+229 01 …"><span class="hint">Le numéro sert à retrouver le fournisseur.</span></div>' +
        '<div class="field"><label for="n-j">Jours de livraison</label><input class="input" id="n-j" placeholder="Ex. lundi et jeudi"></div>' +
        '<div class="banner info">' + ico('info') + '<span>Le fournisseur sera visible par tous les sites de la compagnie.</span></div>',
        '<button type="button" class="btn" data-close>Annuler</button><button type="button" class="btn pri" id="n-ok">' + ico('check') + 'Enregistrer</button>');
      $('#n-ok', d).addEventListener('click', function () {
        var nom = $('#n-nom', d).value.trim(), tel = $('#n-tel', d).value.trim();
        if (nom.length < 2 || tel.replace(/\D/g, '').length < 8) { DP.toast('Le nom et le téléphone sont obligatoires.'); return; }
        var dup = all.filter(function (f) { return f.tel.replace(/\D/g, '').slice(-8) === tel.replace(/\D/g, '').slice(-8); })[0];
        if (dup) { DP.toast('Ce numéro appartient déjà à ' + dup.nom + '.'); return; }
        all.push({ id: Date.now(), nom: nom, tel: tel, jours: $('#n-j', d).value.trim() || 'Non précisé', dette: 0 });
        DP.closeDrawer(); renderStats(); renderTable(); DP.toast('Fournisseur ' + nom + ' créé.');
      });
    });
  }

  /* ---------- Catégories (gérant) : liste, produits de la catégorie, renommer, nouvelle catégorie ---------- */
  function categories() {
    var names = [], st = { q: '' };
    DP.S.catsDispo().forEach(function (n) { names.push(n); });
    var cats = names.map(function (n) { return { nom: n, actif: true }; });
    function prods(c) { return DP.PRODUITS.filter(function (p) { return p.cat === c.nom; }); }
    function renderTable() {
      var q = norm(st.q);
      var l = cats.filter(function (c) { return !q || norm(c.nom).indexOf(q) >= 0; });
      $('#tbl').innerHTML = l.length ? table('<th>Catégorie</th><th class="num">Produits</th><th class="num">Casiers en stock</th><th>État</th>',
        l.map(function (c) {
          var l2 = prods(c), bas = l2.filter(low).length;
          return '<tr class="click" tabindex="0" data-nom="' + esc(c.nom) + '"><td><span class="main-t">' + esc(c.nom) + '</span>' + (bas ? '<span class="sub-t">' + bas + ' produit(s) sous le seuil</span>' : '') + '</td>' +
            '<td class="num">' + l2.length + '</td><td class="num">' + sum(l2, function (p) { return p.stock; }) + '</td><td>' + (c.actif ? badge('Active', 't-green') : badge('Masquée', 't-grey')) + '</td></tr>';
        }).join('')) : '<p class="nores">Aucune catégorie ne correspond.</p>';
    }
    function detail(c) {
      var l = prods(c);
      var d = DP.openDrawer(c.nom,
        '<div class="field"><label for="c-nom">Nom de la catégorie *</label><input class="input" id="c-nom" value="' + esc(c.nom) + '"></div>' +
        '<label class="chk"><input type="checkbox" id="c-on"' + (c.actif ? ' checked' : '') + '> Proposée à la vente et à l\'achat</label>' +
        '<div class="box"><div class="box-t"><b>Produits de cette catégorie</b><span style="font-size:12.5px;color:var(--muted)">' + l.length + '</span></div>' +
        (l.length ? '<div class="rows">' + l.map(function (p) { return '<div class="row"><span>' + esc(p.nom + ' · ' + p.fmt.split(' · ')[0]) + '</span><b>' + p.stock + ' casiers</b></div>'; }).join('') + '</div>' : '<p class="nores" style="padding:10px">Aucun produit.</p>') + '</div>',
        '<button type="button" class="btn" data-close>Annuler</button><button type="button" class="btn pri" id="c-ok">' + ico('check') + 'Enregistrer</button>');
      $('#c-ok', d).addEventListener('click', function () {
        var nom = $('#c-nom', d).value.trim();
        if (nom.length < 2) { DP.toast('Le nom est obligatoire.'); return; }
        if (nom !== c.nom && cats.some(function (x) { return norm(x.nom) === norm(nom); })) { DP.toast('Cette catégorie existe déjà.'); return; }
        l.forEach(function (p) { p.cat = nom; });
        c.nom = nom; c.actif = $('#c-on', d).checked;
        DP.closeDrawer(); renderTable(); DP.toast('Catégorie « ' + nom + ' » enregistrée.');
      });
    }
    $('#sub').textContent = 'Les familles de produits de ' + DP.SITE.nom;
    renderTable();
    $('#q').addEventListener('input', function () { st.q = this.value; renderTable(); });
    $('#tbl').addEventListener('click', function (e) { var tr = e.target.closest('[data-nom]'); if (tr) detail(cats.filter(function (c) { return c.nom === tr.getAttribute('data-nom'); })[0]); });
    $('#tbl').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches('[data-nom]')) e.target.click(); });
    $('#new').addEventListener('click', function () {
      var d = DP.openDrawer('Nouvelle catégorie',
        '<div class="field"><label for="n-nom">Nom de la catégorie *</label><input class="input" id="n-nom" placeholder="Ex. Boissons chaudes"></div>',
        '<button type="button" class="btn" data-close>Annuler</button><button type="button" class="btn pri" id="n-ok">' + ico('check') + 'Créer</button>');
      $('#n-ok', d).addEventListener('click', function () {
        var nom = $('#n-nom', d).value.trim();
        if (nom.length < 2) { DP.toast('Le nom est obligatoire.'); return; }
        if (cats.some(function (x) { return norm(x.nom) === norm(nom); })) { DP.toast('Cette catégorie existe déjà.'); return; }
        DP.S.addCat(nom); cats.push({ nom: nom, actif: true });
        DP.closeDrawer(); renderTable(); DP.toast('Catégorie « ' + nom + ' » créée.');
      });
    });
  }

  var PAGES = { accueil: accueil, produits: produits, fournisseurs: fournisseurs, categories: categories, clients: clients, caisse: caisse, rapports: rapports, parametres: parametres, connexion: connexion };
  document.addEventListener('DOMContentLoaded', function () {
    var p = PAGES[document.body.getAttribute('data-page')];
    if (!p) return;
    if (p !== connexion && !DP.checkAccess()) return;
    p();
    // Infobulle des barres (survol ou focus clavier)
    var tip;
    function show(e) {
      var b = e.target.closest && e.target.closest('[data-tip]'); if (!b) return;
      if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; document.body.appendChild(tip); }
      tip.textContent = b.getAttribute('data-tip'); tip.hidden = false;
      var r = b.getBoundingClientRect(); tip.style.left = (r.left + r.width / 2 + window.scrollX) + 'px'; tip.style.top = (r.top + window.scrollY - 8) + 'px';
    }
    function hide(e) { if (tip && e.target.closest && e.target.closest('[data-tip]')) tip.hidden = true; }
    document.addEventListener('mouseover', show); document.addEventListener('focusin', show);
    document.addEventListener('mouseout', hide); document.addEventListener('focusout', hide);
  });
})();
