/* 英聽練習 — 老師分析頁 */
(function () {
  'use strict';
  var cfg = window.LP_CONFIG || {};
  var $ = function (id) { return document.getElementById(id); };
  var out = $('out');
  document.getElementById('siteTitle').textContent = cfg.SITE_TITLE || '英聽練習';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function pct(x) { return Math.round(x * 100) + '%'; }
  function msg(t) { out.innerHTML = '<p class="muted center pad">' + esc(t) + '</p>'; }

  if (!cfg.SHEET_ENDPOINT) {
    $('controls').hidden = true;
    msg('config.js 尚未設定 SHEET_ENDPOINT，請先完成成績回傳設定。');
    return;
  }

  // 題組選單
  var sets = window.LP_SETS || [];
  $('tSet').innerHTML = sets.map(function (s) {
    return '<option value="' + esc(s.id) + '">' + esc(s.title) + (s.date ? '（' + esc(s.date) + '）' : '') + '</option>';
  }).join('');
  var lastSet = lsGet('lp:teacherSet');
  if (lastSet) $('tSet').value = lastSet;
  $('tKey').value = lsGet('lp:teacherKey') || '';

  var SET = null, Q = [], DATA = null;

  function loadSet(id) {
    return new Promise(function (res, rej) {
      window.__LP_SET = null;
      window.registerSet = function (d) { window.__LP_SET = d; };
      var s = document.createElement('script');
      s.src = 'sets/' + id + '/data.js?t=' + Date.now();
      s.onload = function () { s.remove(); window.__LP_SET ? res(window.__LP_SET) : rej(new Error('題組格式錯誤')); };
      s.onerror = function () { s.remove(); rej(new Error('找不到題組檔案')); };
      document.head.appendChild(s);
    });
  }

  function prepare(set) {
    SET = set; Q = [];
    var n = 0;
    (set.sections || []).forEach(function (sec, si) {
      (sec.questions || []).forEach(function (q) {
        n++;
        q._no = n; q._sec = si;
        q.options = q.options || [];
        q.options.forEach(function (o, oi) { if (!o.key) o.key = 'ABCDE'.charAt(oi); });
        Q.push(q);
      });
    });
  }
  function optOf(q, k) { for (var i = 0; i < q.options.length; i++) if (q.options[i].key === k) return q.options[i]; return null; }
  function trapOf(q, a) { if (!a) return '未作答'; var o = optOf(q, a); return (o && o.trap) || '其他'; }

  $('tLoad').onclick = function () {
    var id = $('tSet').value, key = $('tKey').value.trim();
    if (!id) { msg('目前沒有題組。'); return; }
    if (!key) { msg('請輸入密碼。'); return; }
    lsSet('lp:teacherSet', id);
    msg('載入中…');
    $('tLoad').disabled = true;
    var url = cfg.SHEET_ENDPOINT + '?action=stats&set=' + encodeURIComponent(id) + '&key=' + encodeURIComponent(key);
    Promise.all([loadSet(id), fetch(url).then(function (r) { return r.json(); })])
      .then(function (res) {
        var data = res[1];
        if (!data.ok) {
          msg(data.error === 'key' ? '密碼錯誤，或 Code.gs 的 TEACHER_KEY 還沒改。' : '讀取失敗：' + (data.error || ''));
          return;
        }
        lsSet('lp:teacherKey', key);
        prepare(res[0]);
        DATA = data;
        var classes = [];
        data.rows.forEach(function (r) { if (classes.indexOf(r.cls) < 0) classes.push(r.cls); });
        classes.sort();
        $('tCls').innerHTML = '<option value="">全部班級</option>' + classes.map(function (c) {
          return '<option value="' + esc(c) + '">' + esc(c) + '</option>';
        }).join('');
        $('filters').hidden = false;
        render();
      })
      .catch(function (err) { msg('讀取失敗：' + err.message + '。請確認網路，以及 Apps Script 已重新部署。'); })
      .then(function () { $('tLoad').disabled = false; });
  };
  ['tCls', 'tAtt', 'tSort'].forEach(function (id) { $(id).onchange = function () { if (DATA) render(); }; });

  function selectRows() {
    var cls = $('tCls').value, mode = $('tAtt').value;
    var rows = DATA.rows.filter(function (r) { return !cls || r.cls === cls; });
    if (mode === 'all') return rows;
    var pick = {};
    rows.forEach(function (r) {
      var k = r.cls + '|' + r.seat, cur = pick[k];
      if (!cur || (mode === 'first' ? r.attempt < cur.attempt : r.attempt >= cur.attempt)) pick[k] = r;
    });
    return Object.keys(pick).map(function (k) { return pick[k]; });
  }

  function bar(value, cls) {
    return '<span class="bar-track"><span class="bar-fill ' + (cls || '') + '" style="width:' + Math.max(value > 0 ? 4 : 0, Math.round(value * 100)) + '%"></span></span>';
  }
  function rateCls(p) { return p >= .8 ? 'good' : p >= .5 ? 'mid' : 'low'; }
  function rankRows(obj, unit) {
    var keys = Object.keys(obj).sort(function (a, b) { return obj[b] - obj[a]; });
    if (!keys.length) return '<p class="muted small">沒有資料</p>';
    var max = obj[keys[0]];
    return '<div class="bars-list">' + keys.map(function (k) {
      return '<div class="bar-row"><span class="bar-label">' + esc(k) + '</span>' + bar(obj[k] / max, 'trap') +
        '<span class="bar-val">' + obj[k] + ' ' + unit + '</span></div>';
    }).join('') + '</div>';
  }

  function render() {
    var rows = selectRows();
    if (!rows.length) { out.innerHTML = '<p class="muted center pad">這個條件下還沒有學生交卷。</p>'; return; }
    var n = rows.length;
    var avg = rows.reduce(function (s, r) { return s + r.correct / (r.total || Q.length); }, 0) / n;

    // 每題統計
    var trapCount = {}, skill = {}, skillOrder = [];
    var qs = Q.map(function (q, i) {
      var cnt = {}, ok = 0, blank = 0;
      q.options.forEach(function (o) { cnt[o.key] = 0; });
      rows.forEach(function (r) {
        var a = r.answers[i] || '';
        if (!a) blank++;
        else cnt[a] = (cnt[a] || 0) + 1;
        if (a === q.answer) ok++;
        else { var t = trapOf(q, a); trapCount[t] = (trapCount[t] || 0) + 1; }
      });
      var sk = q.skill || (SET.sections[q._sec] && SET.sections[q._sec].title) || '其他';
      if (!skill[sk]) { skill[sk] = { ok: 0, all: 0 }; skillOrder.push(sk); }
      skill[sk].ok += ok; skill[sk].all += n;
      var top = null;
      Object.keys(cnt).forEach(function (k) { if (k !== q.answer && cnt[k] > 0 && (!top || cnt[k] > cnt[top])) top = k; });
      return { q: q, rate: ok / n, cnt: cnt, blank: blank, top: top };
    });

    // 自評統計
    var keySet = {};
    rows.forEach(function (r) { keySet[r.cls + '|' + r.seat + '|' + r.attempt] = 1; });
    var refl = {};
    DATA.reflections.forEach(function (x) {
      if (keySet[x.cls + '|' + x.seat + '|' + x.attempt]) refl[x.reason] = (refl[x.reason] || 0) + 1;
    });

    var hardest = qs.slice().sort(function (a, b) { return a.rate - b.rate; }).slice(0, 3).filter(function (x) { return x.rate < 1; });

    var html = '<section class="kpis">' +
      kpi('交卷人數', n + ' 人') + kpi('平均答對率', pct(avg)) +
      kpi('最需講解', hardest.length ? hardest.map(function (x) { return '第 ' + x.q._no + ' 題'; }).join('、') : '—') +
      '</section>';

    html += '<div class="t-grid">' +
      '<section class="card"><h2>全班錯因類型</h2><p class="muted small">學生選錯的選項各屬於哪種陷阱（次數）</p>' + rankRows(trapCount, '次') + '</section>' +
      '<section class="card"><h2>學生自評錯因</h2><p class="muted small">學生交卷後自己勾選的原因（次數）</p>' + rankRows(refl, '次') + '</section>' +
      '</div>';

    html += '<section class="card"><h2>各考點答對率</h2><div class="bars-list">' + skillOrder.map(function (k) {
      var p = skill[k].ok / skill[k].all;
      return '<div class="bar-row"><span class="bar-label">' + esc(k) + '</span>' + bar(p, rateCls(p)) + '<span class="bar-val">' + pct(p) + '</span></div>';
    }).join('') + '</div></section>';

    var list = qs.slice();
    if ($('tSort').value === 'rate') list.sort(function (a, b) { return a.rate - b.rate || a.q._no - b.q._no; });
    html += '<section class="card"><h2>每題分析</h2><div class="table-wrap"><table class="t-table"><thead><tr>' +
      '<th>題號</th><th>考點</th><th>答對率</th><th>選項分布</th><th>主要誘答</th></tr></thead><tbody>' +
      list.map(function (x) {
        var dist = x.q.options.map(function (o) {
          var c = o.key === x.q.answer ? 'd-ok' : o.key === x.top ? 'd-top' : '';
          return '<span class="dist ' + c + '">' + esc(o.key) + ' ' + x.cnt[o.key] + '</span>';
        }).join('') + (x.blank ? '<span class="dist">未答 ' + x.blank + '</span>' : '');
        var topO = x.top ? optOf(x.q, x.top) : null;
        var lure = topO ? '<b>' + esc(x.top) + '</b>・' + esc(topO.trap || '其他') +
          (topO.why ? '<div class="muted small">' + esc(topO.why) + '</div>' : '') : '<span class="muted">—</span>';
        return '<tr><td class="num">' + x.q._no + '</td><td>' + esc(x.q.skill || '') + '</td>' +
          '<td class="rate">' + bar(x.rate, rateCls(x.rate)) + '<span>' + pct(x.rate) + '</span></td>' +
          '<td>' + dist + '</td><td class="lure">' + lure + '</td></tr>';
      }).join('') + '</tbody></table></div></section>';

    var stu = rows.slice().sort(function (a, b) {
      return String(a.cls).localeCompare(String(b.cls)) || (Number(a.seat) - Number(b.seat)) || a.attempt - b.attempt;
    });
    html += '<section class="card"><h2>學生列表</h2><div class="table-wrap"><table class="t-table"><thead><tr>' +
      '<th>班級</th><th>座號</th><th>姓名</th><th>答對</th><th>錯題</th><th>主要錯因</th><th>次</th></tr></thead><tbody>' +
      stu.map(function (r) {
        var wrongNos = [], tc = {};
        Q.forEach(function (q, i) {
          var a = r.answers[i] || '';
          if (a !== q.answer) { wrongNos.push(q._no); var t = trapOf(q, a); tc[t] = (tc[t] || 0) + 1; }
        });
        var topT = Object.keys(tc).sort(function (a, b) { return tc[b] - tc[a]; })[0];
        return '<tr><td>' + esc(r.cls) + '</td><td class="num">' + esc(r.seat) + '</td><td>' + esc(r.name) + '</td>' +
          '<td class="num">' + r.correct + '/' + (r.total || Q.length) + '</td>' +
          '<td>' + (wrongNos.length ? wrongNos.join(', ') : '<span class="ok-text">全對</span>') + '</td>' +
          '<td>' + (topT ? esc(topT) + '（' + tc[topT] + '）' : '') + '</td><td class="num">' + r.attempt + '</td></tr>';
      }).join('') + '</tbody></table></div></section>';

    out.innerHTML = html;
  }

  function kpi(label, val) {
    return '<div class="kpi card"><span class="kpi-label">' + esc(label) + '</span><span class="kpi-val">' + esc(val) + '</span></div>';
  }
})();
