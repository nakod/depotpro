/* DépôtPro — pages de référence : Inventaire (liste + nouvel inventaire). Point 21 de docs/ameliorations.md.
   - Comptage à l'aveugle (pleins et vides), heure gardée par ligne : le stock attendu est celui de cette heure,
     les ventes faites ensuite ne créent pas d'écart.
   - Complet (tous les produits du site, contrôle des non comptés) ou partiel (une ou plusieurs catégories).
   - Validation par une autre personne que le compteur : motif par écart, ou renvoi de lignes en recomptage. */
(function () {
  'use strict';
  var DP = window.DP, ico = DP.ico, esc = DP.esc, fcfa = DP.fcfa, $ = DP.$, $$ = DP.$$;
  var CONS = DP.SITE.consigne;
  var ST = { a_valider: ['À valider', 't-amber'], a_recompter: ['À recompter', 't-blue'], valide: ['Validé', 't-green'], ecart: ['Validé avec écart', 't-red'] };

  function scopeLabel(v) { return v.scope === 'complet' ? 'Complet' : 'Partiel · ' + v.cats.join(', '); }
  function ecartOf(l) { return [l.cpt[0] - l.att[0], l.att[1] == null ? 0 : (l.cpt[1] || 0) - l.att[1]]; }
  function valueOf(l) { var e = ecartOf(l), p = DP.prod(l.id); return e[0] * p.achat + e[1] * CONS; }
  function hasGap(l) { var e = ecartOf(l); return e[0] !== 0 || e[1] !== 0; }
  function signed(n, unit) { return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + (unit ? ' ' + unit : ''); }
  function money(n) { return (n > 0 ? '+' : '') + fcfa(n); }

  /* ======================================================================
     LISTE DES INVENTAIRES
     ====================================================================== */
  function liste() {
    var r = DP.role(), blind = r === 'storekeeper', me = DP.ROLES[r].nom, all = DP.INVENTAIRES;
    var state = { f: blind ? (all.some(function (v) { return v.statut === 'a_recompter'; }) ? 'a_recompter' : 'tous') : 'a_valider', q: '' };

    $('#sub').textContent = blind ? 'Vos comptages · vous ne voyez ni le stock attendu ni les écarts' : 'Comptages du site, à valider par une autre personne que le compteur';
    $('#note').innerHTML = ico('info') + '<span>' + (blind
      ? 'Comptez ce qui est vraiment là. Le gérant compare au stock attendu et valide, ou vous renvoie des lignes à recompter.'
      : 'Le stock attendu est celui de <b>l\'heure où chaque ligne a été comptée</b> : on peut compter pendant que le dépôt vend, les ventes faites ensuite ne créent pas d\'écart.') + '</span>';

    function match(v, f) { return f === 'tous' || v.statut === f || (f === 'valide' && v.statut === 'ecart'); }
    function renderStats() {
      var g = [['a_valider', 'À valider'], ['a_recompter', 'À recompter'], ['valide', 'Validés'], ['tous', 'Tous']];
      $('#stats').innerHTML = g.map(function (x) {
        var l = all.filter(function (v) { return match(v, x[0]); }), n = l.reduce(function (a, v) { return a + v.lignes.length; }, 0);
        return '<button type="button" class="stat' + (state.f === x[0] ? ' on' : '') + '" data-f="' + x[0] + '" aria-pressed="' + (state.f === x[0]) + '">' +
          '<span class="l">' + x[1] + '<span class="n">' + l.length + '</span></span><span class="v">' + n + ' <small>produits</small></span></button>';
      }).join('');
    }
    function renderTable() {
      var q = DP.S.norm(state.q);
      var list = all.filter(function (v) { return match(v, state.f) && (!q || DP.S.norm(v.num + ' ' + scopeLabel(v) + ' ' + v.zone + ' ' + v.par).indexOf(q) >= 0); });
      var head = '<tr><th>Inventaire</th><th>Périmètre</th><th class="num">Produits</th>' + (blind ? '' : '<th class="num">Écarts</th>') + '<th>Compté par</th><th>Statut</th><th></th></tr>';
      var body = list.map(function (v) {
        var gaps = v.lignes.filter(hasGap), val = gaps.reduce(function (a, l) { return a + valueOf(l); }, 0), act = '';
        if (!blind && v.statut === 'a_valider' && v.par !== me) act = '<span class="btn sm pri">Valider</span>';
        if (blind && v.statut === 'a_recompter') act = '<a class="btn sm pri" href="nouvel-inventaire.html?recompter=' + v.num + '">Recompter</a>';
        return '<tr class="click" tabindex="0" data-num="' + v.num + '"><td><span class="main-t">' + v.num + '</span><span class="sub-t">' + esc(v.date) + '</span></td>' +
          '<td><span class="main-t">' + esc(scopeLabel(v)) + '</span><span class="sub-t">' + (v.zone ? 'Zone : ' + esc(v.zone) : 'Tout le dépôt') + '</span></td>' +
          '<td class="num">' + v.lignes.length + '</td>' +
          (blind ? '' : '<td class="num">' + (gaps.length ? '<span class="main-t">' + gaps.length + ' produit' + (gaps.length > 1 ? 's' : '') + '</span><span class="sub-t">' + money(val) + '</span>' : '<span class="badge t-green">Aucun</span>') + '</td>') +
          '<td>' + esc(v.par) + '</td><td><span class="badge ' + ST[v.statut][1] + '">' + ST[v.statut][0] + '</span></td><td class="num">' + act + '</td></tr>';
      }).join('');
      $('#tbl').innerHTML = list.length ? '<div class="tbl-scroll"><table><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>'
        : '<p class="nores">' + (state.f === 'a_valider' ? 'Rien à valider. Tout est à jour.' : state.f === 'a_recompter' ? 'Rien à recompter.' : 'Aucun inventaire ne correspond.') + '</p>';
      var n = all.filter(function (v) { return v.statut === (blind ? 'a_recompter' : 'a_valider'); }).length, pill = $('.nl.on .pill');
      if (pill) { pill.textContent = n; pill.hidden = !n; }
    }

    /* ---- Détail : lecture, validation ou recomptage ---- */
    function detail(v) {
      var own = v.par === me, canValidate = !blind && v.statut === 'a_valider' && !own, showAll = false;
      var info = '<div class="rows"><div class="row"><span>Périmètre</span><b>' + esc(scopeLabel(v)) + '</b></div>' +
        '<div class="row"><span>Zone</span><b>' + (v.zone ? esc(v.zone) : 'Tout le dépôt') + '</b></div>' +
        '<div class="row"><span>Compté par</span><b>' + esc(v.par) + ' · ' + esc(v.date) + '</b></div>' +
        (v.validePar ? '<div class="row"><span>Validé par</span><b>' + esc(v.validePar) + '</b></div>' : '') +
        '<div class="row"><span>Statut</span><b>' + ST[v.statut][0] + '</b></div></div>';

      if (blind) {
        var todo = v.lignes.filter(function (l) { return l.recompter; });
        var d0 = DP.openDrawer('Inventaire ' + v.num, info +
          (v.statut === 'a_recompter' ? '<div class="banner warn">' + ico('alert') + '<span>Le gérant vous demande de recompter ' + todo.length + ' produit(s) : ' + esc(todo.map(function (l) { return DP.prod(l.id).nom; }).join(', ')) + '.</span></div>' : '') +
          '<div class="tbl"><table style="min-width:0"><thead><tr><th>Produit</th><th>Heure</th><th class="num">Pleins</th><th class="num">Vides</th></tr></thead><tbody>' +
          v.lignes.map(function (l) { var p = DP.prod(l.id); return '<tr><td><span class="main-t">' + esc(p.nom) + (l.recompter ? ' <span class="badge t-blue">À recompter</span>' : '') + '</span><span class="sub-t">' + esc(p.fmt) + '</span></td><td>' + l.h + '</td><td class="num">' + l.cpt[0] + '</td><td class="num">' + (l.cpt[1] == null ? '—' : l.cpt[1]) + '</td></tr>'; }).join('') +
          '</tbody></table></div>',
          v.statut === 'a_recompter' ? '<button type="button" class="btn" data-close>Fermer</button><a class="btn pri" href="nouvel-inventaire.html?recompter=' + v.num + '">' + ico('scale') + 'Recompter maintenant</a>' : '<button type="button" class="btn" data-close>Fermer</button>');
        return d0;
      }

      var d = DP.openDrawer('Inventaire ' + v.num, info + '<div id="iv-body"></div>',
        canValidate ? '<button type="button" class="btn" data-close>Plus tard</button><button type="button" class="btn pri" id="iv-ok"></button>' : '<button type="button" class="btn" data-close>Fermer</button>');
      d.classList.add('wide');

      function body() {
        var gaps = v.lignes.filter(hasGap), rest = v.lignes.length - gaps.length;
        var shown = showAll ? v.lignes : gaps;
        var h = '';
        if (own && v.statut === 'a_valider') h += '<div class="banner warn">' + ico('lock') + '<span>Vous avez compté cet inventaire : il doit être validé par une autre personne. Seul le propriétaire peut valider son propre comptage (point 19).</span></div>';
        if (v.statut === 'a_recompter') h += '<div class="banner info">' + ico('info') + '<span>En attente du recomptage par le magasinier. Les lignes renvoyées sont marquées « À recompter ».</span></div>';
        h += '<div class="iv-lines">' + (shown.length ? shown.map(function (l) {
          var p = DP.prod(l.id), e = ecartOf(l), gap = hasGap(l), i = v.lignes.indexOf(l);
          var cnt = l.cpt[0] + (l.cpt[1] == null ? '' : ' · ' + l.cpt[1] + ' vides'), att = l.att[0] + (l.att[1] == null ? '' : ' · ' + l.att[1] + ' vides');
          var r2 = '<div class="iv-line' + (gap ? ' gap' : '') + (l.recompter ? ' rc' : '') + '">' +
            '<div class="iv-h"><span><b>' + esc(p.nom) + '</b> <span class="pu">' + esc(p.fmt) + '</span></span>' +
            (gap ? '<span class="badge ' + (l.recompter ? 't-blue">À recompter' : (e[0] < 0 || e[1] < 0 ? 't-red' : 't-amber') + '">' + money(valueOf(l))) + '</span>' : '<span class="badge t-green">Juste</span>') + '</div>' +
            '<div class="iv-g"><div><span>Compté à ' + l.h + '</span><b>' + cnt + '</b></div><div><span>Attendu à ' + l.h + '</span><b>' + att + '</b>' +
            (l.depuis ? '<small>Depuis : ' + signed(l.depuis) + ' (' + (l.depuis < 0 ? 'ventes' : 'achat') + '), sans effet sur l\'écart</small>' : '') + '</div>' +
            '<div><span>Écart</span><b class="' + (gap ? 'neg' : '') + '">' + signed(e[0], 'plein' + (Math.abs(e[0]) > 1 ? 's' : '')) + (l.att[1] == null ? '' : ' · ' + signed(e[1], 'vide' + (Math.abs(e[1]) > 1 ? 's' : ''))) + '</b></div></div>';
          if (gap && canValidate) {
            r2 += '<div class="iv-act"><label class="sr" for="mo-' + i + '">Motif de l\'écart ' + esc(p.nom) + '</label><select class="input" id="mo-' + i + '" data-motif="' + i + '"' + (l.recompter ? ' disabled' : '') + '><option value="">Motif de l\'écart…</option>' +
              DP.MOTIFS.map(function (m) { return '<option' + (l.motif === m ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select>' +
              '<label class="chk"><input type="checkbox" data-rc="' + i + '"' + (l.recompter ? ' checked' : '') + '><span>À recompter</span></label></div>';
          } else if (gap && l.motif) r2 += '<div class="iv-mo">Motif : <b>' + esc(l.motif) + '</b></div>';
          return r2 + '</div>';
        }).join('') : '<p class="nores" style="padding:20px">Aucun écart : le comptage correspond au stock attendu.</p>') + '</div>';
        if (rest && gaps.length) h += '<button type="button" class="link" id="iv-all">' + (showAll ? 'Masquer les ' + rest + ' produits sans écart' : 'Voir aussi les ' + rest + ' produits sans écart') + '</button>';
        var tot = gaps.reduce(function (a, l) { return a + valueOf(l); }, 0);
        h += '<div class="rows"><div class="row total"><span>Valeur des écarts</span><b>' + money(tot) + '</b></div></div>';
        if (canValidate) h += '<p class="hint" style="margin:0;font-size:12.5px;color:var(--muted)">Pour chaque écart : un motif, ou « À recompter » si le chiffre vous semble faux. Le recomptage se fait à l\'aveugle.</p>';
        $('#iv-body', d).innerHTML = h;
        foot();
      }
      function foot() {
        var ok = $('#iv-ok', d); if (!ok) return;
        var gaps = v.lignes.filter(hasGap), rc = gaps.filter(function (l) { return l.recompter; }).length;
        var missing = gaps.filter(function (l) { return !l.recompter && !l.motif; }).length;
        if (rc) { ok.innerHTML = ico('scale') + 'Envoyer en recomptage (' + rc + ')'; ok.disabled = false; }
        else { ok.innerHTML = ico('check') + 'Valider l\'inventaire'; ok.disabled = missing > 0; ok.title = missing ? missing + ' écart(s) sans motif' : ''; }
      }
      d.addEventListener('change', function (e) {
        var t = e.target;
        if (t.matches('[data-motif]')) { v.lignes[+t.getAttribute('data-motif')].motif = t.value; foot(); }
        else if (t.matches('[data-rc]')) { v.lignes[+t.getAttribute('data-rc')].recompter = t.checked; body(); }
      });
      d.addEventListener('click', function (e) {
        if (e.target.closest('#iv-all')) { showAll = !showAll; body(); }
        else if (e.target.closest('#iv-ok')) {
          var gaps = v.lignes.filter(hasGap), rc = gaps.filter(function (l) { return l.recompter; });
          if (rc.length) {
            v.statut = 'a_recompter';
            DP.toast(rc.length + ' produit(s) renvoyé(s) en recomptage à ' + v.par + '.');
          } else {
            v.statut = gaps.length ? 'ecart' : 'valide'; v.validePar = me;
            var tot = gaps.reduce(function (a, l) { return a + valueOf(l); }, 0);
            DP.toast(gaps.length ? 'Inventaire ' + v.num + ' validé : stock corrigé sur ' + gaps.length + ' produit(s), valeur ' + money(tot) + '.' : 'Inventaire ' + v.num + ' validé : aucun écart.');
          }
          DP.closeDrawer(); renderStats(); renderTable();
        }
      });
      body();
    }

    renderStats(); renderTable();
    $('#stats').addEventListener('click', function (e) { var b = e.target.closest('[data-f]'); if (b) { state.f = b.getAttribute('data-f'); renderStats(); renderTable(); } });
    $('#q').addEventListener('input', function () { state.q = this.value; renderTable(); });
    $('#tbl').addEventListener('click', function (e) {
      if (e.target.closest('a')) return;
      var tr = e.target.closest('[data-num]');
      if (tr) detail(all.filter(function (v) { return v.num === tr.getAttribute('data-num'); })[0]);
    });
    $('#tbl').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches('[data-num]')) e.target.click(); });
  }

  /* ======================================================================
     NOUVEL INVENTAIRE (et recomptage)
     ====================================================================== */
  function nouvel() {
    var r = DP.role(), me = DP.ROLES[r].nom;
    var m = /[?&]recompter=([A-Z0-9-]+)/.exec(location.search);
    var src = m ? DP.INVENTAIRES.filter(function (v) { return v.num === m[1] && v.statut === 'a_recompter'; })[0] : null;
    var recount = !!src, KEY = recount ? 'dp-tpl-inv-rc' : 'dp-tpl-inv', NUM = recount ? src.num : 'I-000015';
    var STEPS = recount ? ['Recomptage', 'Envoyé'] : ['Périmètre', 'Comptage', 'Envoyé'];
    var S = { step: 1, scope: 'complet', cats: [], zone: '', counts: {}, q: '', show: 'tous', keep: {} };

    var draft = DP.S.loadDraft(KEY);
    if (draft && draft.counts && Object.keys(draft.counts).length && (!recount || draft.num === NUM)) {
      S.scope = draft.scope; S.cats = draft.cats || []; S.zone = draft.zone || ''; S.counts = draft.counts;
      if (!recount) S.step = 2;
      setTimeout(function () { DP.toast('Comptage en cours repris (brouillon gardé sur l\'appareil).'); }, 300);
    }
    if (recount) { S.scope = src.scope; S.cats = src.cats; S.zone = src.zone; }
    function save() { DP.S.saveDraft(KEY, { num: NUM, scope: S.scope, cats: S.cats, zone: S.zone, counts: S.counts }); }

    function last() { return STEPS.length; }
    function countStep() { return recount ? 1 : 2; }
    function scopeProducts() {
      if (recount) return src.lignes.filter(function (l) { return l.recompter; }).map(function (l) { return DP.prod(l.id); });
      return DP.PRODUITS.filter(function (p) { return S.scope === 'complet' || S.cats.indexOf(p.cat) >= 0; });
    }
    function isCounted(p) { var c = S.counts[p.id]; return !!c && c.f != null && (!p.consigne || c.e != null); }
    function stats() {
      var list = scopeProducts(), done = list.filter(isCounted), f = 0, e = 0;
      list.forEach(function (p) { var c = S.counts[p.id]; if (c) { f += c.f || 0; e += c.e || 0; } });
      return { list: list, done: done, todo: list.filter(function (p) { return !isCounted(p); }), f: f, e: e };
    }
    function hhmm() { var d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
    function setCount(id, k, val) {
      var c = S.counts[id] || (S.counts[id] = { f: null, e: null, h: '' });
      c[k] = val == null || isNaN(val) ? null : Math.max(0, val);
      if (c.f == null && c.e == null) delete S.counts[id];
      else c.h = hhmm(); // heure de la dernière saisie : le serveur calcule l'attendu à cette heure
      save();
    }

    function top() {
      $('#ed-top').innerHTML = '<a class="x" href="inventaire.html" aria-label="Fermer et revenir aux inventaires">' + ico('x') + '</a>' +
        '<span class="ed-site">' + esc(DP.SITE.nom) + '</span><span class="spacer"></span>' + DP.S.steps(STEPS, S.step);
    }
    function pageTitle() {
      return '<div class="ed-title"><h1>' + (recount ? 'Recomptage ' + NUM : 'Nouvel inventaire') + '</h1><span class="saved" id="saved">' + ico('save') + 'Brouillon gardé sur l\'appareil</span></div>';
    }

    /* ---- Étape 1 : périmètre ---- */
    function stepScope() {
      var byCat = {};
      DP.PRODUITS.forEach(function (p) { byCat[p.cat] = (byCat[p.cat] || 0) + 1; });
      return '<div class="banner info">' + ico('info') + '<span><b>Comptage à l\'aveugle</b> : comptez ce qui est vraiment là. Vous ne verrez pas le stock attendu ; ' +
        (r === 'manager' ? 'une autre personne' : 'le gérant') + ' comparera et validera.</span></div>' +
        '<section class="box" aria-labelledby="t-sc"><div class="box-t"><b id="t-sc">Que comptez-vous ?</b></div><div class="scopes">' +
        '<button type="button" class="scope' + (S.scope === 'complet' ? ' on' : '') + '" data-scope="complet" aria-pressed="' + (S.scope === 'complet') + '">' + ico('crate') +
        '<span><b>Inventaire complet</b><span>Tous les produits du site · ' + DP.PRODUITS.length + ' produits. Avant l\'envoi, l\'écran vous montre ceux qui n\'ont pas été comptés.</span></span></button>' +
        '<button type="button" class="scope' + (S.scope === 'partiel' ? ' on' : '') + '" data-scope="partiel" aria-pressed="' + (S.scope === 'partiel') + '">' + ico('scale') +
        '<span><b>Inventaire partiel</b><span>Une ou plusieurs catégories, pour un contrôle rapide (par exemple les bières chaque soir).</span></span></button></div>' +
        (S.scope === 'partiel' ? '<div class="field"><span class="lbl">Catégories à compter</span><div class="pick-cats">' + Object.keys(byCat).map(function (c) {
          var on = S.cats.indexOf(c) >= 0;
          return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-pcat="' + esc(c) + '" aria-pressed="' + on + '">' + esc(c) + ' <small>' + byCat[c] + '</small></button>';
        }).join('') + '</div></div>' : '') + '</section>' +
        (DP.SITE.zones && DP.SITE.zones.length ? '<section class="box" aria-labelledby="t-z"><div class="box-t"><b id="t-z">Où comptez-vous ?</b><span style="font-size:12.5px;color:var(--muted)">Facultatif</span></div>' +
          '<div class="pick-cats">' + [''].concat(DP.SITE.zones).map(function (z) {
            return '<button type="button" class="chip' + (S.zone === z ? ' on' : '') + '" data-zone="' + esc(z) + '" aria-pressed="' + (S.zone === z) + '">' + (z ? esc(z) : 'Tout le dépôt') + '</button>';
          }).join('') + '</div><span class="hint" style="font-size:12.5px;color:var(--muted)">Si un produit est rangé à plusieurs endroits, faites un inventaire par zone : les quantités s\'additionnent à la validation.</span></section>' : '');
    }

    /* ---- Étape de comptage ---- */
    function cnt(p, k, v, label) {
      return '<span class="qty"><button type="button" data-cd="' + p.id + '|' + k + '" aria-label="Un ' + label + ' de moins (' + esc(p.nom) + ')">' + ico('minus') + '</button>' +
        '<input type="text" inputmode="numeric" autocomplete="off" placeholder="—" value="' + (v == null ? '' : v) + '" data-cs="' + p.id + '|' + k + '" aria-label="' + label + 's comptés ' + esc(p.nom + ' ' + p.fmt) + '">' +
        '<button type="button" data-ci="' + p.id + '|' + k + '" aria-label="Un ' + label + ' de plus (' + esc(p.nom) + ')">' + ico('plus') + '</button></span>';
    }
    function rowsHtml() {
      var s = stats(), q = DP.S.norm(S.q);
      var list = s.list.filter(function (p) {
        // « À compter » garde visibles les produits qu'on vient de toucher, jusqu'au prochain changement de filtre
        return (S.show === 'tous' || (S.show === 'todo' ? !isCounted(p) || S.keep[p.id] : isCounted(p))) && (!q || DP.S.norm(p.nom + ' ' + p.fmt + ' ' + p.cat).indexOf(q) >= 0);
      });
      if (!list.length) return '<div class="empty">' + (S.show === 'todo' && !q ? 'Tout est compté. Vérifiez la feuille, puis envoyez.' : 'Aucun produit ne correspond.') + '</div>';
      var cat = '', h = '';
      list.forEach(function (p) {
        if (p.cat !== cat) { cat = p.cat; h += '<div class="cnt-grp">' + esc(cat) + '</div>'; }
        var c = S.counts[p.id] || {}, ok = isCounted(p);
        h += '<div class="cnt-row' + (ok ? ' ok' : '') + '" data-row="' + p.id + '"><div class="cnt-p"><span class="dot" style="background:' + p.c[0] + ';color:' + p.c[1] + '">' + p.ab + '</span>' +
          '<span><b>' + esc(p.nom) + '</b><span>' + esc(p.fmt) + ' · ' + (ok ? ico('check') + 'compté à ' + c.h : c.h ? 'en cours' : 'non compté') + '</span></span></div>' +
          '<div class="cnt-c"><label><span>Pleins</span>' + cnt(p, 'f', c.f, 'plein') + '</label>' +
          (p.consigne ? '<label><span>Vides</span>' + cnt(p, 'e', c.e, 'vide') + '</label>' : '') + '</div></div>';
      });
      return h;
    }
    function filterChips() {
      var s = stats();
      return [['todo', 'À compter', s.todo.length], ['ok', 'Comptés', s.done.length], ['tous', 'Tous', s.list.length]].map(function (x) {
        return '<button type="button" class="chip' + (S.show === x[0] ? ' on' : '') + '" data-show="' + x[0] + '" aria-pressed="' + (S.show === x[0]) + '">' + x[1] + ' <small>' + x[2] + '</small></button>';
      }).join('');
    }
    function stepCount() {
      return (recount ? '<div class="banner warn">' + ico('alert') + '<span>Le gérant vous demande de recompter ces produits. Comptez à nouveau, sans vous fier au premier chiffre.</span></div>' : '') +
        '<section class="box" aria-labelledby="t-c"><div class="box-t"><b id="t-c">' + (recount ? 'Produits à recompter' : 'Comptage') + '</b>' +
        '<span style="font-size:12.5px;color:var(--muted)">' + esc(recount ? scopeLabel(src) : S.scope === 'complet' ? 'Inventaire complet' : 'Partiel · ' + S.cats.join(', ')) + (S.zone ? ' · ' + esc(S.zone) : '') + '</span></div>' +
        '<div class="search" style="max-width:none">' + ico('search') + '<label class="sr" for="cq">Rechercher un produit</label><input class="input" id="cq" placeholder="Rechercher ou scanner un code-barres" value="' + esc(S.q) + '"></div>' +
        '<div class="pick-cats" id="show">' + filterChips() + '</div>' +
        '<p class="hint" style="margin:0;font-size:12.5px;color:var(--muted)">« − » sur un produit non compté met 0. L\'heure de chaque ligne est gardée : le stock attendu sera celui de cette heure.</p>' +
        '<div class="cnt-list" id="rows">' + rowsHtml() + '</div></section>';
    }

    /* ---- Fin ---- */
    function done() {
      var s = stats();
      return '<div class="done"><div class="ok">' + ico('check') + '</div><h2>' + (recount ? 'Recomptage de ' + NUM + ' envoyé' : 'Inventaire ' + NUM + ' envoyé') + '</h2>' +
        '<p>' + s.done.length + ' produit(s) · ' + s.f + ' casier(s) plein(s) · ' + s.e + ' vide(s)' + (S.zone ? ' · ' + esc(S.zone) : '') + '.</p>' +
        '<p>Le stock ne bouge qu\'à la validation, par une autre personne que vous. ' + (r === 'storekeeper' ? 'Le gérant peut vous renvoyer des lignes à recompter.' : '') + '</p>' +
        '<div class="acts"><a class="btn big" href="inventaire.html">' + ico('back') + 'Retour aux inventaires</a><a class="btn pri big" href="nouvel-inventaire.html">' + ico('plus') + 'Nouvel inventaire</a></div></div>';
    }

    /* ---- Feuille de comptage (aperçu) ---- */
    function sheet() {
      var s = stats();
      var lines = s.done.length ? s.done.map(function (p) {
        var c = S.counts[p.id];
        return '<div class="line"><div><b>' + esc(p.nom) + '</b> <span class="pu">' + esc(p.fmt.split(' · ')[0]) + ' · ' + c.h + '</span></div>' +
          '<div class="st">' + c.f + (p.consigne ? ' <span class="pu">+ ' + c.e + ' v.</span>' : '') + '</div></div>';
      }).join('') : '<div class="empty">Les produits comptés s\'affichent ici.</div>';
      return '<div class="paper"><div class="paper-h"><div class="t"><h2>Feuille de comptage</h2><span class="meta">' + NUM + '</span><button type="button" class="x paper-x" data-close-paper aria-label="Fermer">' + ico('x') + '</button></div>' +
        '<div class="meta">' + esc(DP.SITE.nom) + ' · ' + DP.S.now() + (S.zone ? ' · ' + esc(S.zone) : '') + '</div><div class="meta">Compté par : <b style="color:var(--ink)">' + esc(me) + '</b></div></div>' +
        '<div class="paper-b">' + lines + '</div><div class="paper-f"><div class="rows">' +
        '<div class="row"><span>Produits comptés</span><b>' + s.done.length + ' / ' + s.list.length + '</b></div>' +
        '<div class="row"><span>Casiers pleins</span><b>' + s.f + '</b></div><div class="row"><span>Casiers vides</span><b>' + s.e + '</b></div>' +
        (s.todo.length && S.step === countStep() ? '<div class="row"><span>Pas encore comptés</span><b style="color:var(--amber)">' + s.todo.length + '</b></div>' : '') + '</div></div></div>';
    }

    function bottom() {
      var bb = $('#bb'), s = stats();
      $('.bottombar').hidden = S.step === last();
      if (!recount && S.step === 1) {
        var ok = S.scope === 'complet' || S.cats.length;
        bb.innerHTML = '<div class="tot"><span>À compter</span><b>' + s.list.length + ' produits</b></div><span class="spacer"></span>' +
          '<button type="button" class="btn pri big" id="start"' + (ok ? '' : ' disabled') + ' title="' + (ok ? '' : 'Choisissez au moins une catégorie') + '">' + ico('scale') + 'Commencer le comptage</button>';
      } else if (S.step === countStep()) {
        bb.innerHTML = (recount ? '' : '<button type="button" class="btn big" id="prev">' + ico('back') + '<span>Périmètre</span></button>') +
          '<div class="tot"><span>Comptés</span><b>' + s.done.length + ' / ' + s.list.length + '</b></div>' +
          '<button type="button" class="btn see" id="see">' + ico('receipt') + 'Feuille</button><span class="spacer"></span>' +
          '<button type="button" class="btn pri big" id="send"' + (s.done.length || Object.keys(S.counts).length ? '' : ' disabled') + '>' + ico('send') + (recount ? 'Envoyer le recomptage' : 'Envoyer pour validation') + '</button>';
      }
    }

    function render() {
      top();
      var main = S.step === last() ? done() : (!recount && S.step === 1 ? stepScope() : stepCount());
      $('#ed-main').innerHTML = (S.step !== last() ? pageTitle() : '') + main;
      $('#ed-side').innerHTML = sheet();
      $('#ed-side').hidden = !recount && S.step === 1;
      bottom();
    }
    // Mise à jour légère pendant le comptage : la liste, les filtres, la feuille et la barre du bas
    function refresh(keepFocus) {
      var a = document.activeElement, key = a && a.getAttribute && a.getAttribute('data-cs'), pos = a && a.selectionStart;
      $('#rows').innerHTML = rowsHtml(); $('#show').innerHTML = filterChips();
      $('#ed-side').innerHTML = sheet(); bottom();
      if (keepFocus && key) { var n = document.querySelector('[data-cs="' + key + '"]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) { /* rien */ } } }
    }

    function send() {
      var s = stats();
      if (s.todo.length) {
        var d = DP.openDrawer(s.todo.length + ' produit(s) pas encore compté(s)',
          '<p style="margin:0">' + (recount ? 'Ces produits sont à recompter :' : S.scope === 'complet' ? 'Dans un inventaire complet, chaque produit du site doit avoir un chiffre :' : 'Ces produits font partie des catégories choisies :') + '</p>' +
          '<div class="plist">' + s.todo.map(function (p) { var c = S.counts[p.id]; return '<div class="pitem" style="cursor:default"><span class="ini">' + p.ab + '</span><span><b>' + esc(p.nom) + '</b><span>' + esc(p.fmt) + (c && c.f != null && p.consigne ? ' · vides non comptés' : '') + '</span></span></div>'; }).join('') + '</div>' +
          '<div class="banner info">' + ico('info') + '<span>S\'il n\'y en a vraiment aucun, choisissez « Il n\'y en a pas » : ils seront comptés à 0.</span></div>',
          '<button type="button" class="btn" id="todo-count">' + ico('scale') + 'Les compter</button><button type="button" class="btn pri" id="todo-zero">Il n\'y en a pas : envoyer</button>');
        $('#todo-count', d).addEventListener('click', function () { DP.closeDrawer(); S.show = 'todo'; S.keep = {}; S.q = ''; render(); window.scrollTo(0, 0); });
        $('#todo-zero', d).addEventListener('click', function () {
          s.todo.forEach(function (p) { var c = S.counts[p.id] || {}; setCount(p.id, 'f', c.f == null ? 0 : c.f); if (p.consigne) setCount(p.id, 'e', c.e == null ? 0 : c.e); });
          DP.closeDrawer(); finish();
        });
        return;
      }
      finish();
    }
    function finish() {
      var b = $('#send'); if (b) { b.disabled = true; b.textContent = 'Envoi…'; }
      setTimeout(function () {
        DP.S.dropDraft(KEY);
        if (recount) { src.lignes.forEach(function (l) { if (l.recompter) { var c = S.counts[l.id]; l.cpt = [c.f, c.e]; l.h = c.h; l.recompter = false; } }); src.statut = 'a_valider'; }
        S.step = last(); render(); window.scrollTo(0, 0);
      }, 400);
    }

    /* ---- Événements ---- */
    document.addEventListener('click', function (e) {
      var t = e.target, b;
      if ((b = t.closest('[data-scope]'))) { S.scope = b.getAttribute('data-scope'); render(); }
      else if ((b = t.closest('[data-pcat]'))) { var c = b.getAttribute('data-pcat'), i = S.cats.indexOf(c); if (i >= 0) S.cats.splice(i, 1); else S.cats.push(c); render(); }
      else if ((b = t.closest('[data-zone]'))) { S.zone = b.getAttribute('data-zone'); render(); }
      else if ((b = t.closest('[data-show]'))) { S.show = b.getAttribute('data-show'); S.keep = {}; refresh(); }
      else if ((b = t.closest('[data-ci]')) || (b = t.closest('[data-cd]'))) {
        var inc = b.hasAttribute('data-ci'), parts = b.getAttribute(inc ? 'data-ci' : 'data-cd').split('|'), cur = (S.counts[parts[0]] || {})[parts[1]];
        S.keep[parts[0]] = true;
        setCount(parts[0], parts[1], cur == null ? (inc ? 1 : 0) : cur + (inc ? 1 : -1));
        refresh();
      }
      else if (t.closest('#start')) { S.step = 2; S.show = 'tous'; S.keep = {}; save(); render(); window.scrollTo(0, 0); }
      else if (t.closest('#prev')) { S.step = 1; render(); }
      else if (t.closest('#send')) send();
      else if (t.closest('#see')) $('#ed-side').classList.add('open');
      else if (t.closest('[data-close-paper]')) $('#ed-side').classList.remove('open');
      else if (t.id === 'ed-side') $('#ed-side').classList.remove('open');
    });
    document.addEventListener('input', function (e) {
      var t = e.target;
      if (t.id === 'cq') { S.q = t.value; $('#rows').innerHTML = rowsHtml(); }
      else if (t.matches('[data-cs]')) {
        var parts = t.getAttribute('data-cs').split('|'), digits = t.value.replace(/\D/g, '');
        S.keep[parts[0]] = true;
        setCount(parts[0], parts[1], digits === '' ? null : parseInt(digits, 10));
        clearTimeout(t._t); t._t = setTimeout(function () { refresh(true); }, 500);
      }
    });

    if (!DP.checkAccess()) return;
    if (m && !src) { DP.toast('Cet inventaire n\'a rien à recompter.'); }
    render();
  }

  document.addEventListener('DOMContentLoaded', function () {
    var p = document.body.getAttribute('data-page');
    if (p === 'inventaire-liste') { if (DP.checkAccess()) liste(); }
    else if (p === 'inventaire-nouvel') nouvel();
  });
})();
