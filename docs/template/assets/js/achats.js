/* DépôtPro — pages de référence : Achats (liste + nouvel achat). Points 7, 10, 12 et 14 de docs/ameliorations.md.
   Gérant : produits → règlement → terminé (l'achat est validé tout de suite).
   Magasinier : comptage à l'aveugle, sans prix → envoyé au gérant, qui valide depuis la liste. */
(function () {
  'use strict';
  var DP = window.DP, ico = DP.ico, esc = DP.esc, fcfa = DP.fcfa, $ = DP.$, $$ = DP.$$;
  var CONS = DP.SITE.consigne;
  var ST = { a_valider: ['À valider', 't-amber'], valide: ['Validé', 't-green'], ecart: ['Validé avec écart', 't-red'] };

  /* ======================================================================
     LISTE DES ACHATS
     ====================================================================== */
  function liste() {
    var r = DP.role(), blind = r === 'storekeeper';
    var all = DP.ACHATS;
    var state = { f: blind ? 'tous' : 'a_valider', q: '' };

    $('#sub').textContent = blind ? 'Réceptions du site · vous ne voyez ni les montants ni les quantités facturées' : 'Achats et réceptions du site';
    if (blind) $('#blind').hidden = false;

    function count(s) { return all.filter(function (a) { return s === 'tous' || a.statut === s; }); }
    function renderStats() {
      var g = [['a_valider', 'À valider'], ['ecart', 'Avec écart'], ['valide', 'Validés'], ['tous', 'Tous']];
      $('#stats').innerHTML = g.map(function (x) {
        var l = count(x[0]), mt = l.reduce(function (a, v) { return a + v.mt; }, 0), cs = l.reduce(function (a, v) { return a + v.casiers; }, 0);
        return '<button type="button" class="stat' + (state.f === x[0] ? ' on' : '') + '" data-f="' + x[0] + '" aria-pressed="' + (state.f === x[0]) + '">' +
          '<span class="l">' + x[1] + '<span class="n">' + l.length + '</span></span>' +
          '<span class="v">' + (blind ? cs + ' <small>casiers</small>' : fcfa(mt)) + '</span></button>';
      }).join('');
    }
    function renderTable() {
      var q = DP.S.norm(state.q);
      var list = all.filter(function (a) { return (state.f === 'tous' || a.statut === state.f) && (!q || DP.S.norm(a.num + ' ' + a.fourn + ' ' + a.bon).indexOf(q) >= 0); });
      var head = '<tr><th>Achat</th><th>Fournisseur</th><th class="num">Casiers</th>' + (blind ? '' : '<th class="num">Montant</th>') + '<th>Saisi par</th><th>Statut</th><th></th></tr>';
      var body = list.map(function (a) {
        return '<tr class="click" tabindex="0" data-num="' + a.num + '"><td><span class="main-t">' + a.num + '</span><span class="sub-t">' + esc(a.date) + '</span></td>' +
          '<td><span class="main-t">' + esc(a.fourn) + '</span><span class="sub-t">' + (a.bon ? esc(a.bon) : 'Sans n° de bon') + '</span></td>' +
          '<td class="num">' + a.casiers + '</td>' + (blind ? '' : '<td class="num"><b>' + fcfa(a.mt) + '</b></td>') +
          '<td>' + esc(a.par) + '</td><td><span class="badge ' + ST[a.statut][1] + '">' + ST[a.statut][0] + '</span></td>' +
          '<td class="num">' + (!blind && a.statut === 'a_valider' ? '<span class="btn sm pri">Valider</span>' : '') + '</td></tr>';
      }).join('');
      $('#tbl').innerHTML = list.length ? '<div class="tbl-scroll"><table><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>'
        : '<p class="nores">' + (state.f === 'a_valider' ? 'Rien à valider. Tout est à jour.' : 'Aucun achat ne correspond.') + '</p>';
      var n = count('a_valider').length, pill = $('.nl.on .pill');
      if (pill) { pill.textContent = n; pill.hidden = !n; }
    }

    function detail(a) {
      var canValidate = !blind && a.statut === 'a_valider';
      var rows = a.lignes.map(function (l, i) {
        var p = DP.prod(l[0]);
        return '<tr><td><span class="main-t">' + esc(p.nom) + '</span><span class="sub-t">' + esc(p.fmt) + '</span></td><td class="num">' + l[1] + '</td>' +
          (blind ? '' : '<td class="num">' + (canValidate ? '<input class="input" style="width:84px;text-align:right" type="number" inputmode="numeric" min="0" value="' + l[2] + '" data-fact="' + i + '" aria-label="Quantité facturée ' + esc(p.nom) + '">' : l[2]) + '</td>' +
            '<td class="num" data-ec="' + i + '">' + ecart(l[1], l[2]) + '</td>') + '</tr>';
      }).join('');
      var d = DP.openDrawer('Achat ' + a.num,
        '<div class="rows"><div class="row"><span>Fournisseur</span><b>' + esc(a.fourn) + '</b></div><div class="row"><span>Date</span><b>' + esc(a.date) + '</b></div>' +
        '<div class="row"><span>N° du bon</span><b>' + (a.bon ? esc(a.bon) : '—') + '</b></div><div class="row"><span>Compté par</span><b>' + esc(a.par) + '</b></div>' +
        '<div class="row"><span>Statut</span><b>' + ST[a.statut][0] + '</b></div></div>' +
        '<div class="tbl"><table style="min-width:0"><thead><tr><th>Produit</th><th class="num">Compté</th>' + (blind ? '' : '<th class="num">Facturé</th><th class="num">Écart</th>') + '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
        (blind ? '<div class="banner info">' + ico('info') + '<span>Comptage à l\'aveugle : le gérant compare votre comptage à la facture et valide.</span></div>'
          : '<button type="button" class="photo ok" data-soon="Photo du bon de livraison">' + ico('camera') + '<span><b>Photo du bon</b><span>Toucher pour l\'agrandir</span></span></button>' +
          '<div id="ec-banner"></div>' +
          '<div class="rows"><div class="row total"><span>Montant facturé</span><b>' + fcfa(a.mt) + '</b></div></div>'),
        canValidate ? '<button type="button" class="btn" data-close>Plus tard</button><button type="button" class="btn pri" id="ok">' + ico('check') + 'Valider l\'achat</button>' : '<button type="button" class="btn" data-close>Fermer</button>');
      function refresh() {
        var tot = 0;
        a.lignes.forEach(function (l, i) { var ec = $('[data-ec="' + i + '"]', d); if (ec) ec.innerHTML = ecart(l[1], l[2]); tot += l[1] - l[2]; });
        var b = $('#ec-banner', d);
        if (b) b.innerHTML = tot ? '<div class="banner warn">' + ico('alert') + '<span>Écart de ' + Math.abs(tot) + ' casier(s) entre le comptage et la facture. Une alerte « écart de réception » sera envoyée.</span></div>' : '';
      }
      $$('[data-fact]', d).forEach(function (inp) {
        inp.addEventListener('input', function () { a.lignes[+inp.getAttribute('data-fact')][2] = +inp.value || 0; refresh(); });
      });
      refresh();
      var ok = $('#ok', d);
      if (ok) ok.addEventListener('click', function () {
        var diff = a.lignes.some(function (l) { return l[1] !== l[2]; });
        a.statut = diff ? 'ecart' : 'valide'; a.par = a.par;
        DP.closeDrawer(); renderStats(); renderTable();
        DP.toast('Achat ' + a.num + ' validé : le stock est mis à jour (+' + a.lignes.reduce(function (s, l) { return s + l[1]; }, 0) + ' casiers).');
      });
    }
    function ecart(c, f) { var e = c - f; return e === 0 ? '<span class="badge t-green">0</span>' : '<span class="badge t-red">' + (e > 0 ? '+' : '−') + Math.abs(e) + '</span>'; }

    renderStats(); renderTable();
    $('#stats').addEventListener('click', function (e) { var b = e.target.closest('[data-f]'); if (b) { state.f = b.getAttribute('data-f'); renderStats(); renderTable(); } });
    $('#q').addEventListener('input', function () { state.q = this.value; renderTable(); });
    $('#tbl').addEventListener('click', function (e) { var tr = e.target.closest('[data-num]'); if (tr) detail(all.filter(function (a) { return a.num === tr.getAttribute('data-num'); })[0]); });
    $('#tbl').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches('[data-num]')) e.target.click(); });
  }

  /* ======================================================================
     NOUVEL ACHAT
     ====================================================================== */
  function nouvel() {
    var r = DP.role(), blind = r === 'storekeeper', KEY = 'dp-tpl-achat', NUM = 'A-000062';
    var STEPS = blind ? ['Comptage', 'Envoyé'] : ['Produits', 'Règlement', 'Terminé'];
    var S = { step: 1, fourn: null, cart: {}, order: [], prix: {}, vides: 0, bon: '', photo: '', cat: 'Tous', q: '',
      pay: {}, refs: {} };

    var draft = DP.S.loadDraft(KEY);
    if (draft && draft.order && draft.order.length) {
      S.cart = draft.cart; S.order = draft.order; S.prix = draft.prix || {}; S.vides = draft.vides || 0; S.bon = draft.bon || '';
      S.fourn = DP.FOURNISSEURS.filter(function (f) { return f.id === draft.fourn; })[0] || null;
      setTimeout(function () { DP.toast('Achat en cours repris (brouillon gardé sur l\'appareil).'); }, 300);
    }
    function save() { DP.S.saveDraft(KEY, { cart: S.cart, order: S.order, prix: S.prix, vides: S.vides, bon: S.bon, fourn: S.fourn && S.fourn.id }); }

    function price(p) { return S.prix[p.id] != null ? S.prix[p.id] : p.achat; }
    function calc() {
      var lines = S.order.map(function (id) { var p = DP.prod(id); return { p: p, q: S.cart[id], pu: price(p) }; });
      var mar = 0, n = 0, cons = 0;
      lines.forEach(function (l) { mar += l.q * l.pu; n += l.q; if (l.p.consigne) cons += l.q; });
      var consNet = (cons - S.vides) * CONS;
      return { lines: lines, mar: mar, n: n, cons: cons, consNet: consNet, total: mar + consNet };
    }
    function setQty(id, q) {
      if (id === 'vides') S.vides = Math.max(0, q);
      else if (q > 0) { if (!S.cart[id]) S.order.push(id); S.cart[id] = q; }
      else { delete S.cart[id]; S.order = S.order.filter(function (x) { return x !== id; }); }
      save(); render(S.step === 1);
    }

    function top() {
      $('#ed-top').innerHTML = '<a class="x" href="achats.html" aria-label="Fermer et revenir aux achats">' + ico('x') + '</a>' +
        '<span class="ed-site">' + esc(DP.SITE.nom) + '</span><span class="spacer"></span>' +
        DP.S.steps(STEPS, S.step);
    }

    /* ---- Bon d'achat (aperçu en direct) ---- */
    function bon(c) {
      var edit = S.step === 1;
      var lines = c.lines.length ? c.lines.map(function (l) {
        return '<div class="line"><div><b>' + esc(l.p.nom) + '</b> <span class="pu">' + esc(l.p.fmt.split(' · ')[0]) + (blind ? '' : ' · ' + fcfa(l.pu)) + '</span></div>' +
          '<div class="st">' + (blind ? l.q + ' cas.' : fcfa(l.q * l.pu)) + '</div>' +
          (edit ? '<div class="ctl">' + DP.S.qty(l.p.id, l.q, l.p.nom) +
            (blind ? '' : '<label class="pu-wrap" for="pu-' + l.p.id + '">Prix<input class="input price-in" id="pu-' + l.p.id + '" type="number" inputmode="numeric" min="0" value="' + l.pu + '" data-pu="' + l.p.id + '" aria-label="Prix d\'achat d\'un casier de ' + esc(l.p.nom) + '"></label>') +
            '<button type="button" class="trash" data-del="' + l.p.id + '" aria-label="Retirer ' + esc(l.p.nom) + '">' + ico('trash') + '</button></div>'
            : '<div class="pu" style="grid-column:1/-1">' + l.q + (blind ? ' casier(s)' : ' × ' + fcfa(l.pu)) + '</div>') + '</div>';
      }).join('') : '<div class="empty">Touchez les produits déchargés pour les compter.</div>';

      var vides = '<div class="box" style="margin:10px 0 4px"><div class="box-t"><span><b>Vides rendus au chauffeur</b><br><span style="font-size:12.5px;color:var(--muted)">Casiers vides repartis avec le camion</span></span>' +
        (edit ? DP.S.qty('vides', S.vides, 'casier vide rendu') : '<b>' + S.vides + '</b>') + '</div></div>';

      var foot = blind
        ? '<div class="rows"><div class="row"><span>Casiers comptés</span><b>' + c.n + '</b></div><div class="row"><span>Vides rendus</span><b>' + S.vides + '</b></div></div>'
        : '<div class="rows"><div class="row"><span>Marchandises (' + c.n + ' casiers)</span><b>' + fcfa(c.mar) + '</b></div>' +
          (c.cons || S.vides ? '<div class="row"><span>Consigne (' + c.cons + ' reçus − ' + S.vides + ' rendus) × ' + fcfa(CONS) + '</span><b>' + fcfa(c.consNet) + '</b></div>' : '') +
          '<div class="row total"><span>Total à régler</span><b>' + fcfa(c.total) + '</b></div></div>' +
          (S.step >= 2 ? '<div class="rows" style="margin-top:8px;border-top:1px dashed #CBD4D0;padding-top:6px">' +
            MODES.filter(function (m) { return amt(m[0]) > 0; }).map(function (m) { return '<div class="row"><span>' + esc(m[0]) + '</span><b>' + fcfa(amt(m[0])) + '</b></div>'; }).join('') +
            (paid(c) < c.total ? '<div class="row"><span>Reste dû au fournisseur</span><b>' + fcfa(c.total - paid(c)) + '</b></div>' : '') + '</div>' : '');

      return '<div class="paper"><div class="paper-h"><div class="t"><h2>' + (blind ? 'Comptage' : 'Bon d\'achat') + '</h2><span class="meta">' + NUM + '</span><button type="button" class="x paper-x" data-close-paper aria-label="Fermer">' + ico('x') + '</button></div>' +
        '<div class="meta">' + esc(DP.SITE.nom) + ' · ' + DP.S.now() + '</div>' +
        '<div class="meta">Fournisseur : <b style="color:var(--ink)">' + (S.fourn ? esc(S.fourn.nom) : '—') + '</b>' + (S.bon ? ' · ' + esc(S.bon) : '') + '</div></div>' +
        '<div class="paper-b">' + lines + vides + '</div><div class="paper-f">' + foot + '</div></div>';
    }

    /* ---- Étape 1 ---- */
    function step1() {
      var f = S.fourn;
      return (blind ? '<div class="banner info">' + ico('info') + '<span><b>Comptez ce qui est vraiment déchargé</b>, sans regarder la facture. Le gérant comparera et validera.</span></div>' : '') +
        '<section class="box" aria-labelledby="t-f"><div class="box-t"><b id="t-f">Fournisseur</b></div>' +
        (!f ? DP.S.comboHtml(FOURN_COMBO)
          : '<div class="picker"><div class="chosen"><span class="ini">' + esc(f.nom.slice(0, 2).toUpperCase()) + '</span>' +
            '<span><b>' + esc(f.nom) + '</b><span>' + esc(f.tel + ' · livre : ' + f.jours) + '</span></span></div>' +
            '<button type="button" class="btn" id="reset-fourn">' + ico('x') + '<span>Changer</span></button></div>') + '</section>' +
        '<section class="box" aria-labelledby="t-d"><div class="box-t"><b id="t-d">Document du chauffeur</b><span style="font-size:12.5px;color:var(--muted)">Facultatif</span></div>' +
        '<div class="grid2"><div class="field"><label for="bon">N° du bon de livraison ou de la facture</label><input class="input" id="bon" value="' + esc(S.bon) + '" placeholder="Ex. BL 48214"></div>' +
        '<div class="field"><span class="lbl">Photo du bon</span><label class="photo' + (S.photo ? ' ok' : '') + '" for="photo">' + ico('camera') + '<span><b>' + (S.photo ? 'Photo ajoutée' : 'Prendre une photo') + '</b><span>' + (S.photo ? esc(S.photo) : 'Avec l\'appareil photo du téléphone') + '</span></span></label>' +
        '<input class="sr" type="file" id="photo" accept="image/*" capture="environment"></div></div></section>' +
        '<section class="box" aria-labelledby="t-p"><div class="box-t"><b id="t-p">Produits reçus</b><span style="font-size:12.5px;color:var(--muted)">Un appui = un casier (ou un pack)</span></div>' +
        '<div class="combo-row"><div class="search" style="max-width:none">' + ico('search') + '<label class="sr" for="pq">Rechercher un produit</label><input class="input" id="pq" placeholder="Rechercher ou scanner un code-barres" value="' + esc(S.q) + '"></div>' +
        (blind ? '' : '<button type="button" class="btn combo-add" id="new-prod" aria-label="Nouveau produit" title="Nouveau produit">' + ico('plus') + '</button>') + '</div>' +
        DP.S.chipsBox(S.cat) + '<div class="tiles" id="tiles"></div></section>';
    }
    function renderTiles() {
      DP.S.chipsSync(S.cat);
      $('#tiles').innerHTML = DP.S.tiles({ q: S.q, cat: S.cat, cart: S.cart,
        price: function (p) { return blind ? '' : fcfa(price(p)); },
        sub: function (p) { return '<span>En stock : ' + p.stock + '</span>'; } });
      var empty = $('#tiles .empty');
      if (empty && S.q.trim()) {
        empty.innerHTML = 'Aucun produit ne correspond à « ' + esc(S.q.trim()) + ' ».' + (blind
          ? '<span class="hint" style="display:block;margin-top:4px">Demandez au gérant de l\'ajouter au catalogue.</span>'
          : '<button type="button" class="combo-new" data-new-prod style="margin-top:10px">' + ico('plus') + 'Créer le produit « ' + esc(S.q.trim()) + ' »</button>');
      }
    }

    /* ---- Étape 2 : règlement (gérant) ----
       Même présentation que la vente : une ligne par mode, « Le reste », ✕ pour effacer.
       Ce qui n'est pas payé maintenant reste dû au fournisseur (rien à choisir pour « plus tard »).
       On ne paie pas plus que le total : pas de monnaie à rendre côté achat. */
    var MODES = [['Espèces', 'F', '#E3F3EC', '#0F7B5F'], ['MTN MoMo', 'M', '#FEF6D8', '#8A6100'], ['Moov Money', 'M', '#E7F0FA', '#1D5FA8'], ['Virement', 'V', '#EEF0F3', '#334155']];
    function amt(m) { return parseInt(String(S.pay[m] || '').replace(/\D/g, ''), 10) || 0; }
    function sumPay() { var t = 0; MODES.forEach(function (m) { t += amt(m[0]); }); return t; }
    function paid(c) { return Math.min(c.total, sumPay()); }
    function step2() {
      var c = calc(), sum = sumPay(), rest = Math.max(0, c.total - sum);
      var h = '<div class="pay-amount"><span>À régler à ' + esc(S.fourn.nom) + '</span><b>' + fcfa(c.total) + '</b></div>' +
        '<section class="box"><div class="box-t"><b>Comment payez-vous le fournisseur ?</b><span style="font-size:12.5px;color:var(--muted)">Remplissez une ligne, ou plusieurs. Le reste sera dû au fournisseur.</span></div><div class="pay-rows">';
      MODES.forEach(function (m, ix) {
        var k = m[0], v = amt(k);
        h += '<div class="pay-row' + (v ? ' on' : '') + '">' +
          '<label class="nm" for="pay-' + ix + '"><i style="background:' + m[2] + ';color:' + m[3] + '">' + m[1] + '</i><span>' + k + '</span></label>' +
          '<span class="amt-wrap"><input class="input amt" id="pay-' + ix + '" data-pay="' + k + '" inputmode="numeric" autocomplete="off" placeholder="—" value="' + (v ? fcfa(v).replace(/\s*FCFA$/, '') : '') + '">' +
          (v ? '<button type="button" class="clr" data-clr="' + k + '" aria-label="Effacer le montant ' + k + '" title="Effacer">' + ico('x') + '</button>' : '') + '</span>' +
          '<button type="button" class="btn sm" data-rest="' + k + '"' + (rest ? '' : ' disabled') + ' title="Mettre dans cette ligne ce qui reste à payer">Le reste</button>';
        if (k !== 'Espèces' && v) {
          h += '<div class="more field"><label for="ref-' + ix + '">Référence ' + (k === 'Virement' ? 'du virement' : 'de la transaction ' + k) + '</label><input class="input" id="ref-' + ix + '" data-ref="' + k + '" value="' + esc(S.refs[k] || '') + '" placeholder="Facultatif" autocomplete="off"></div>';
        }
        h += '</div>';
      });
      h += '</div>';
      var cls = 'change', lab, val;
      if (sum > c.total) { cls += ' neg'; lab = 'Trop saisi'; val = sum - c.total; }
      else if (rest) { cls += ' neg'; lab = sum ? 'Reste dû au fournisseur' : 'Rien payé : tout reste dû'; val = rest; }
      else { lab = 'Tout est payé'; val = 0; }
      h += '<div class="' + cls + '" id="change"><span>' + lab + '</span><b>' + fcfa(val) + '</b></div>';
      if (rest && sum <= c.total) h += '<div class="banner warn" style="margin-top:10px">' + ico('info') + '<span>' + fcfa(rest) + ' s\'ajoutent à ce que vous devez à ' + esc(S.fourn.nom) + ' (' + fcfa(S.fourn.dette + rest) + ' au total).</span></div>';
      return h + '</section>';
    }
    function canPay() { var c = calc(); return sumPay() <= c.total; }

    /* ---- Fin ---- */
    function done() {
      var c = calc();
      if (blind) {
        return '<div class="done"><div class="ok">' + ico('check') + '</div><h2>Comptage envoyé au gérant</h2>' +
          '<p>' + esc(S.fourn.nom) + ' · ' + c.n + ' casier(s) comptés · ' + S.vides + ' vide(s) rendus.</p>' +
          '<p>Le stock bougera quand le gérant aura validé l\'achat.</p>' +
          '<div class="acts"><a class="btn pri big" href="nouvel-achat.html">' + ico('plus') + 'Nouvel achat</a><a class="btn big" href="achats.html">' + ico('back') + 'Retour aux achats</a></div></div>';
      }
      return '<div class="done"><div class="ok">' + ico('check') + '</div><h2>Achat ' + NUM + ' validé</h2>' +
        '<p>' + esc(S.fourn.nom) + ' · ' + c.n + ' casier(s) · <b>' + fcfa(c.total) + '</b></p>' +
        '<p>Le stock est mis à jour (+' + c.n + ' casiers pleins, −' + S.vides + ' vides).' + (paid(c) < c.total ? ' Reste dû au fournisseur : <b>' + fcfa(c.total - paid(c)) + '</b>.' : '') + '</p>' +
        '<div class="acts"><button type="button" class="btn big" data-soon="Imprimer le bon d\'achat">' + ico('print') + 'Imprimer le bon</button>' +
        '<a class="btn big" href="achats.html">' + ico('back') + 'Retour aux achats</a><a class="btn pri big" href="nouvel-achat.html" style="grid-column:1/-1">' + ico('plus') + 'Nouvel achat</a></div></div>';
    }

    function bottom(c) {
      var bb = $('#bb'), last = blind ? 2 : 3;
      $('.bottombar').hidden = S.step === last;
      if (S.step === 1) {
        var ready = c.n && S.fourn;
        bb.innerHTML = '<div class="tot"><span>' + (blind ? 'Casiers comptés' : 'Total') + '</span><b>' + (blind ? c.n : fcfa(c.total)) + '</b></div>' +
          '<button type="button" class="btn see" id="see">' + ico('receipt') + (blind ? 'Comptage' : 'Bon') + ' (' + c.n + ')</button><span class="spacer"></span>' +
          (c.n ? '<button type="button" class="btn ghost" id="clear">Vider</button>' : '') +
          '<button type="button" class="btn pri big" id="next"' + (ready ? '' : ' disabled') + ' title="' + (S.fourn ? '' : 'Choisissez le fournisseur') + '">' +
          (blind ? ico('send') + 'Envoyer au gérant' : 'Continuer : règlement') + '</button>';
      } else if (S.step === 2 && !blind) {
        bb.innerHTML = '<button type="button" class="btn big" id="prev">' + ico('back') + '<span>Retour</span></button>' +
          '<button type="button" class="btn see" id="see">' + ico('receipt') + 'Bon</button><span class="spacer"></span>' +
          '<div class="tot" style="text-align:right"><span>Total</span><b>' + fcfa(c.total) + '</b></div>' +
          '<button type="button" class="btn pri big" id="validate"' + (canPay() ? '' : ' disabled') + '>' + ico('check') + 'Valider l\'achat</button>';
      }
    }

    function render(keepMain) {
      var c = calc(), last = blind ? 2 : 3;
      top();
      if (!keepMain) {
        $('#ed-main').innerHTML = (S.step !== last ? pageTitle() : '') + (S.step === 1 ? step1() : S.step === last ? done() : step2());
        if (S.step === 1) { renderTiles(); DP.S.comboInit(FOURN_COMBO); }
      } else if (S.step === 1) renderTiles();
      $('#ed-side').innerHTML = bon(c);
      bottom(c);
    }

    /* ---- Fournisseur ---- */
    /* Fournisseur : même champ que le client de la vente (recherche dès 3 caractères, liste sans montant,
       (+) pour créer). Le magasinier ne crée pas de fournisseur : il prévient le gérant. */
    var FOURN_COMBO = {
      id: 'fo', label: 'Rechercher un fournisseur', min: 3, items: DP.FOURNISSEURS,
      newLabel: blind ? '' : 'Ajouter un fournisseur',
      noNew: 'Demandez au gérant de le créer.',
      placeholder: 'Nom ou téléphone du fournisseur (3 caractères minimum)',
      hint: 'Obligatoire.',
      line: function (f) { return { t: f.nom, s: f.tel + ' · livre : ' + f.jours, tel: f.tel }; },
      onPick: function (f) { S.fourn = f; save(); render(); },
      onNew: function (q) { newFourn(q); }
    };

    function newFourn(prefill) {
      prefill = prefill || '';
      var isTel = prefill.replace(/[\s.+-]/g, '').length >= 3 && /^[\d\s.+-]+$/.test(prefill);
      var d = DP.openDrawer('Nouveau fournisseur',
        '<div class="field"><label for="nf-nom">Nom du fournisseur *</label><input class="input" id="nf-nom" value="' + esc(isTel ? '' : prefill) + '" placeholder="Ex. Brasserie du Littoral"></div>' +
        '<div class="field"><label for="nf-tel">Téléphone *</label><div class="phone"><span>🇧🇯 +229</span><input class="input" id="nf-tel" inputmode="tel" value="' + esc(isTel ? prefill : '') + '" placeholder="01 21 00 00 00"></div>' +
        '<span class="hint" id="nf-hint">Le numéro sert à retrouver le fournisseur.</span></div>' +
        '<div class="field"><label for="nf-j">Jours de livraison</label><input class="input" id="nf-j" placeholder="Ex. lundi et jeudi"></div>' +
        '<div class="banner info">' + ico('info') + '<span>Le fournisseur sera visible par tous les sites de la compagnie.</span></div>',
        '<button type="button" class="btn" data-close>Annuler</button><button type="button" class="btn pri" id="nf-ok">' + ico('check') + 'Enregistrer</button>');
      var tel = $('#nf-tel', d), hint = $('#nf-hint', d), dup = null;
      tel.addEventListener('input', function () {
        var digits = tel.value.replace(/\D/g, '');
        dup = DP.FOURNISSEURS.filter(function (f) { return f.tel && f.tel.replace(/\D/g, '').slice(-10) === digits; })[0] || null;
        hint.innerHTML = dup ? '<span class="banner warn" style="padding:8px 10px">' + ico('alert') + '<span>Ce fournisseur existe déjà : <b>' + esc(dup.nom) + '</b>. <button type="button" class="link" id="nf-use">Le choisir</button></span></span>' : 'Le numéro sert à retrouver le fournisseur.';
        var u = $('#nf-use', d); if (u) u.addEventListener('click', function () { S.fourn = dup; DP.closeDrawer(); save(); render(); });
      });
      if (isTel) tel.dispatchEvent(new Event('input'));
      setTimeout(function () { (isTel || !prefill ? $('#nf-nom', d) : tel).focus(); }, 50);
      $('#nf-ok', d).addEventListener('click', function () {
        var nom = $('#nf-nom', d).value.trim();
        if (nom.length < 2 || tel.value.replace(/\D/g, '').length < 8) { DP.toast('Le nom et le téléphone sont obligatoires.'); return; }
        if (dup) { DP.toast('Ce numéro appartient déjà à ' + dup.nom + '.'); return; }
        var f = { id: Date.now(), nom: nom, tel: '+229 ' + tel.value, jours: $('#nf-j', d).value || 'Non précisé', dette: 0 };
        DP.FOURNISSEURS.push(f); S.fourn = f; DP.closeDrawer(); save(); render(); DP.toast('Fournisseur ' + nom + ' créé.');
      });
    }

    /* ---- Nouveau produit : panneau commun (saisie.js) ---- */
    function newProduct(prefill) {
      if (blind) { DP.toast('Demandez au gérant d\'ajouter ce produit au catalogue du site.'); return; }
      DP.S.newProduct(prefill, function (p) {
        S.q = ''; var q = $('#pq'); if (q) q.value = '';
        setQty(p.id, 1); render();
        DP.toast(p.nom + ' créé et ajouté à l\'achat.');
      });
    }

    // Titre de l'écran, juste au-dessus de la première section, avec l'état du brouillon
    function pageTitle() {
      return '<div class="ed-title"><h1>Nouvel achat</h1><span class="saved" id="saved">' + ico('save') + 'Brouillon gardé sur l\'appareil</span></div>';
    }

    /* ---- Événements ---- */
    document.addEventListener('click', function (e) {
      var t = e.target, b;
      if ((b = t.closest('[data-add]'))) { var id = b.getAttribute('data-add'); setQty(id, (S.cart[id] || 0) + 1); }
      else if ((b = t.closest('[data-inc]'))) { var i1 = b.getAttribute('data-inc'); setQty(i1, (i1 === 'vides' ? S.vides : S.cart[i1] || 0) + 1); }
      else if ((b = t.closest('[data-dec]'))) { var i2 = b.getAttribute('data-dec'); setQty(i2, (i2 === 'vides' ? S.vides : S.cart[i2] || 0) - 1); }
      else if ((b = t.closest('[data-del]'))) { setQty(b.getAttribute('data-del'), 0); }
      else if ((b = t.closest('[data-cat]'))) { S.cat = b.getAttribute('data-cat'); renderTiles(); }
      else if ((b = t.closest('[data-clr]'))) {
        var kc = b.getAttribute('data-clr'); S.pay[kc] = '';
        render(); var fi = document.querySelector('[data-pay="' + kc + '"]'); if (fi) fi.focus();
      }
      else if ((b = t.closest('[data-rest]'))) { var kr = b.getAttribute('data-rest'), c0 = calc(); S.pay[kr] = String(amt(kr) + Math.max(0, c0.total - sumPay())); render(); }
      else if (t.closest('#reset-fourn')) { S.fourn = null; save(); render(); setTimeout(function () { var i = $('#fo-q'); if (i) i.focus(); }, 0); }
      else if (t.closest('#new-prod') || t.closest('[data-new-prod]')) newProduct(S.q.trim());
      else if (t.closest('#clear')) { S.cart = {}; S.order = []; S.vides = 0; save(); render(); }
      else if (t.closest('#see')) $('#ed-side').classList.add('open');
      else if (t.closest('[data-close-paper]')) $('#ed-side').classList.remove('open');
      else if (t.id === 'ed-side') $('#ed-side').classList.remove('open');
      else if (t.closest('#next')) {
        if (!S.fourn) { DP.toast('Choisissez d\'abord le fournisseur.'); return; }
        if (blind) { DP.S.dropDraft(KEY); S.step = 2; render(); window.scrollTo(0, 0); return; }
        S.step = 2; render(); window.scrollTo(0, 0);
      }
      else if (t.closest('#prev')) { S.step = 1; render(); }
      else if (t.closest('#validate')) {
        if (!canPay()) return;
        var v = $('#validate'); v.disabled = true; v.textContent = 'Enregistrement…';
        setTimeout(function () { DP.S.dropDraft(KEY); S.step = 3; render(); window.scrollTo(0, 0); }, 500);
      }
    });
    document.addEventListener('input', function (e) {
      var t = e.target;
      if (t.id === 'pq') { S.q = t.value; renderTiles(); }
      else if (t.id === 'bon') { S.bon = t.value; save(); $('#ed-side').innerHTML = bon(calc()); }
      else if (t.matches('[data-set]')) { var v = parseInt(t.value, 10), id = t.getAttribute('data-set'); if (!isNaN(v)) { clearTimeout(t._t); t._t = setTimeout(function () { setQty(id, v); }, 400); } }
      else if (t.matches('[data-pu]')) {
        var pid = t.getAttribute('data-pu'); S.prix[pid] = +t.value || 0; save(); clearTimeout(t._t);
        t._t = setTimeout(function () { var pos = t.selectionStart; render(true); var n = $('#pu-' + pid); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) { /* nombre */ } } }, 600);
      }
      else if (t.matches('[data-pay]')) {
        // garde le curseur dans le champ pendant que les totaux se mettent à jour
        var k2 = t.getAttribute('data-pay'), pos = t.selectionStart, before = t.value.length;
        S.pay[k2] = t.value.replace(/\D/g, '');
        render();
        var n = document.querySelector('[data-pay="' + k2 + '"]');
        if (n) { n.focus(); var p2 = Math.max(0, pos + n.value.length - before); try { n.setSelectionRange(p2, p2); } catch (x) { /* rien */ } }
      }
      else if (t.matches('[data-ref]')) S.refs[t.getAttribute('data-ref')] = t.value;
    });
    document.addEventListener('change', function (e) {
      if (e.target.id === 'photo' && e.target.files && e.target.files[0]) { S.photo = e.target.files[0].name; render(); DP.toast('Photo du bon ajoutée.'); }
    });

    if (!DP.checkAccess()) return;
    render();
  }

  document.addEventListener('DOMContentLoaded', function () {
    var p = document.body.getAttribute('data-page');
    if (p === 'achats-liste') { if (DP.checkAccess()) liste(); }
    else if (p === 'achat-nouvel') nouvel();
  });
})();
