/* 英聽練習 — 作答頁 */
(function () {
  'use strict';

  var cfg = window.LP_CONFIG || {};
  var app = document.getElementById('app');
  var progressEl = document.getElementById('progress');
  var siteTitle = cfg.SITE_TITLE || '英聽練習';
  document.getElementById('siteTitle').textContent = siteTitle;

  // ---------- 小工具 ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var store = {
    get: function (k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 無痕模式等 */ } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  function fail(msg) {
    app.innerHTML = '<div class="card center"><h2>無法開啟題組</h2><p class="muted">' + esc(msg) +
      '</p><p><a class="btn" href="index.html">回題組列表</a></p></div>';
  }

  // ---------- 載入題組 ----------
  var params = new URLSearchParams(location.search);
  var setId = params.get('set') || '';
  if (!/^[\w-]+$/.test(setId)) { fail('網址缺少正確的題組代號。'); return; }
  var base = 'sets/' + setId + '/';

  window.registerSet = function (data) { window.__LP_SET = data; };
  var s = document.createElement('script');
  s.src = base + 'data.js';
  s.onload = function () {
    if (!window.__LP_SET) { fail('題組檔案格式不正確。'); return; }
    init(window.__LP_SET);
  };
  s.onerror = function () { fail('找不到題組「' + setId + '」。'); };
  document.head.appendChild(s);

  // ---------- 狀態 ----------
  var SET, QUESTIONS = [], PLAY_LIMIT, ALLOW_RETAKE, state, stateKey;
  var REFLECT_OPTIONS = cfg.REFLECT_OPTIONS || [];
  // 各錯因類型的建議（出題時 option.trap 請用這些名稱，config.js 可用 TRAP_TIPS 增補）
  var TRAP_TIPS = {
    '音近混淆': '練習發音相近的字（thirteen / thirty、walk / work），特別注意重音位置。',
    '數字時間': '邊聽邊在紙上記下數字；注意 instead of、later、earlier、half 等會改變數字的字。',
    '關鍵字陷阱': '選項裡出現聽到的字不代表正確，要比對整句的意思。',
    '疑問詞誤判': '先抓住第一個疑問詞（How often / How long / Where / Why），決定要回答哪一類資訊。',
    '細節遺漏': '播放前先看選項，預測要聽的人、時、地、事，聽的時候對號入座。',
    '推論判斷': '綜合多個線索判斷地點、人物關係或說話者的意思，不要只靠單一個字。',
    '慣用語': '整理常見的問句與回應（Would you mind…? → Not at all.），整句背起來。',
    '否定轉折': '特別注意 but、however、not、instead of 後面的內容，答案常在那裡。',
    '未作答': '每題都要作答；沒把握時用刪去法先刪掉明顯不對的選項。',
    '其他': '再聽一次並對照逐字稿，找出沒聽懂的地方。'
  };
  if (cfg.TRAP_TIPS) for (var tk in cfg.TRAP_TIPS) TRAP_TIPS[tk] = cfg.TRAP_TIPS[tk];
  var player = { busy: false, stop: null, qid: null };

  function init(data) {
    SET = data;
    PLAY_LIMIT = data.playLimit || cfg.DEFAULT_PLAY_LIMIT || 2;
    ALLOW_RETAKE = data.allowRetake != null ? data.allowRetake : !!cfg.DEFAULT_ALLOW_RETAKE;
    document.title = (data.title || '英聽練習') + '｜' + siteTitle;

    var n = 0;
    (data.sections || []).forEach(function (sec, si) {
      (sec.questions || []).forEach(function (q, qi) {
        n++;
        q._no = n;
        q._id = 'q' + n;
        q._sec = si;
        if (!q.options) q.options = [];
        q.options.forEach(function (o, oi) { if (!o.key) o.key = 'ABCDE'.charAt(oi); });
        QUESTIONS.push(q);
      });
    });
    if (!QUESTIONS.length) { fail('這個題組沒有題目。'); return; }
    flushPending();
    renderLogin();
  }

  function keyFor(stu) { return 'lp:' + setId + ':' + stu.cls + '-' + stu.seat; }
  function save() { if (stateKey) store.set(stateKey, state); }

  // ---------- 1. 登入 ----------
  function renderLogin() {
    progressEl.hidden = true;
    var last = store.get('lp:lastStudent') || {};
    var classField;
    if (cfg.CLASSES && cfg.CLASSES.length) {
      classField = '<select id="fCls" required><option value="">請選擇</option>' +
        cfg.CLASSES.map(function (c) {
          return '<option' + (c === last.cls ? ' selected' : '') + '>' + esc(c) + '</option>';
        }).join('') + '</select>';
    } else {
      classField = '<input id="fCls" required placeholder="例如 701" value="' + esc(last.cls || '') + '" autocomplete="off">';
    }
    app.innerHTML =
      '<section class="hero"><p class="eyebrow">' + esc(siteTitle) + '</p>' +
      '<h1>' + esc(SET.title) + '</h1>' +
      '<p class="muted">共 ' + QUESTIONS.length + ' 題 · 每題音檔可播放 <b>' + PLAY_LIMIT + '</b> 次</p></section>' +
      '<form class="card form" id="loginForm" novalidate>' +
      '<div class="field"><label for="fCls">班級</label>' + classField + '</div>' +
      '<div class="field"><label for="fSeat">座號</label><input id="fSeat" required inputmode="numeric" placeholder="例如 12" value="' + esc(last.seat || '') + '" autocomplete="off"></div>' +
      '<div class="field"><label for="fName">姓名</label><input id="fName" required placeholder="請輸入姓名" value="' + esc(last.name || '') + '" autocomplete="off"></div>' +
      '<p class="form-error" id="loginErr" hidden></p>' +
      '<div class="rules"><b>作答須知</b><ul>' +
      '<li>每題按「播放」才會出聲，播放中無法暫停或拖曳。</li>' +
      '<li>每題最多播放 ' + PLAY_LIMIT + ' 次，用完就鎖定，重新整理頁面也不會恢復。</li>' +
      '<li>全部作答完畢後按「交卷」，送出後會看到答案與逐字稿。</li></ul></div>' +
      '<button class="btn btn-primary btn-block" type="submit">開始作答</button>' +
      '</form>' +
      '<p class="center"><button class="link-btn" type="button" id="soundTest">先測試音量</button></p>';

    document.getElementById('soundTest').onclick = function () {
      speak([{ who: 'N', text: 'This is a sound check. Can you hear me clearly?' }], function () {});
    };
    document.getElementById('loginForm').onsubmit = function (e) {
      e.preventDefault();
      var stu = {
        cls: document.getElementById('fCls').value.trim(),
        seat: document.getElementById('fSeat').value.trim().replace(/^0+(?=\d)/, ''),
        name: document.getElementById('fName').value.trim()
      };
      var err = document.getElementById('loginErr');
      if (!stu.cls || !stu.seat || !stu.name) { err.textContent = '請填寫班級、座號和姓名。'; err.hidden = false; return; }
      if (!/^\d{1,3}$/.test(stu.seat)) { err.textContent = '座號請填數字。'; err.hidden = false; return; }
      store.set('lp:lastStudent', stu);
      stateKey = keyFor(stu);
      var saved = store.get(stateKey);
      if (saved && saved.student && saved.student.name !== stu.name) {
        err.textContent = '這個班級座號已經用「' + saved.student.name + '」作答過，請確認座號是否正確。';
        err.hidden = false;
        return;
      }
      if (saved && saved.submitted) { state = saved; renderResult(); return; }
      state = saved || {
        student: stu, answers: {}, plays: {}, startedAt: Date.now(),
        submitted: false, attempt: (saved && saved.attempt) || 1
      };
      save();
      renderTest();
    };
  }

  // ---------- 2. 作答 ----------
  function optionHTML(q, o, mode) {
    var inner = '';
    if (o.image) inner += '<img src="' + esc(base + o.image) + '" alt="選項 ' + esc(o.key) + '" loading="lazy">';
    if (o.emoji) inner += '<span class="opt-emoji" aria-hidden="true">' + esc(o.emoji) + '</span>';
    if (o.text) inner += '<span class="opt-text">' + esc(o.text) + '</span>';
    var picked = state.answers[q._id] === o.key;
    var cls = 'opt' + (o.image || o.emoji ? ' opt-pic' : '') + (picked ? ' picked' : '');
    if (mode === 'review') {
      if (o.key === q.answer) cls += ' correct';
      else if (picked) cls += ' wrong';
      return '<div class="' + cls + '"><span class="opt-key">' + esc(o.key) + '</span>' + inner + '</div>';
    }
    return '<button type="button" class="' + cls + '" data-q="' + q._id + '" data-k="' + esc(o.key) + '">' +
      '<span class="opt-key">' + esc(o.key) + '</span>' + inner + '</button>';
  }

  function playerHTML(q, mode) {
    if (mode === 'review') {
      return '<button type="button" class="play" data-play="' + q._id + '"><span class="play-icon">▶</span><span class="play-label">重聽</span></button>';
    }
    var used = state.plays[q._id] || 0;
    var left = PLAY_LIMIT - used;
    var dots = '';
    for (var i = 0; i < PLAY_LIMIT; i++) dots += '<i class="' + (i < used ? 'used' : '') + '"></i>';
    return '<button type="button" class="play" data-play="' + q._id + '"' + (left <= 0 ? ' disabled' : '') + '>' +
      '<span class="play-icon">' + (left <= 0 ? '🔒' : '▶') + '</span>' +
      '<span class="play-label">' + (left <= 0 ? '已播完' : '播放（剩 ' + left + ' 次）') + '</span>' +
      '<span class="dots" aria-hidden="true">' + dots + '</span></button>';
  }

  function questionHTML(q, mode) {
    var pics = q.options.some(function (o) { return o.image || o.emoji; });
    var keyOnly = q.options.every(function (o) { return !o.image && !o.emoji && !o.text; });
    var html = '<article class="q card" id="' + q._id + '">' +
      '<div class="q-head"><span class="q-no">' + q._no + '</span>' + playerHTML(q, mode) + '</div>';
    if (q.image) html += '<img class="q-image" src="' + esc(base + q.image) + '" alt="第 ' + q._no + ' 題圖片" loading="lazy">';
    if (q.prompt) html += '<p class="q-prompt">' + esc(q.prompt) + '</p>';
    html += '<div class="opts' + (pics ? ' opts-pic' : keyOnly ? ' opts-key' : '') + '">' +
      q.options.map(function (o) { return optionHTML(q, o, mode); }).join('') + '</div>';
    if (mode === 'review') {
      var mine = state.answers[q._id];
      var ok = mine === q.answer;
      var tags = '';
      if (q.skill) tags += '<span class="tag tag-skill">考點：' + esc(q.skill) + '</span>';
      if (!ok) tags += '<span class="tag tag-trap">' + esc(trapOf(q, mine)) + '</span>';
      html += '<div class="review ' + (ok ? 'is-ok' : 'is-bad') + '">' +
        '<p class="verdict">' + (ok ? '✓ 答對' : '✗ 答錯') + '　你的答案：' + esc(mine || '未作答') + '　正確答案：' + esc(q.answer) + '</p>' +
        (tags ? '<p class="tags">' + tags + '</p>' : '');
      var picked = optOf(q, mine);
      if (!ok && picked && picked.why) {
        html += '<div class="why"><b>你選的 ' + esc(mine) + ' 為什麼錯？</b><p>' + esc(picked.why) + '</p></div>';
      }
      if (q.transcript) html += '<details open><summary>逐字稿</summary><p class="transcript">' + esc(q.transcript) + '</p></details>';
      if (q.explanation) html += '<details open><summary>解析</summary><p class="transcript">' + esc(q.explanation) + '</p></details>';
      if (!ok && REFLECT_OPTIONS.length) {
        var cur = (state.reflections || {})[q._id];
        html += '<div class="reflect"><p class="reflect-q">你覺得自己錯在哪裡？</p><div class="chips">' +
          REFLECT_OPTIONS.map(function (r) {
            return '<button type="button" class="chip' + (cur === r ? ' on' : '') + '" data-reflect="' + q._id + '" data-r="' + esc(r) + '">' + esc(r) + '</button>';
          }).join('') + '</div></div>';
      }
      html += '</div>';
    }
    return html + '</article>';
  }

  function sectionsHTML(mode) {
    return (SET.sections || []).map(function (sec, si) {
      var qs = QUESTIONS.filter(function (q) { return q._sec === si; });
      return '<section class="sec"><h2 class="sec-title">' + esc(sec.title || '') + '</h2>' +
        (sec.instruction ? '<p class="muted sec-ins">' + esc(sec.instruction) + '</p>' : '') +
        qs.map(function (q) { return questionHTML(q, mode); }).join('') + '</section>';
    }).join('');
  }

  function updateProgress() {
    var done = QUESTIONS.filter(function (q) { return state.answers[q._id]; }).length;
    progressEl.hidden = false;
    progressEl.textContent = '已作答 ' + done + ' / ' + QUESTIONS.length;
    return done;
  }

  function renderTest() {
    var stu = state.student;
    app.innerHTML =
      '<section class="hero compact"><h1>' + esc(SET.title) + '</h1>' +
      '<p class="muted">' + esc(stu.cls) + ' 班 ' + esc(stu.seat) + ' 號 ' + esc(stu.name) +
      ' · 每題可播放 ' + PLAY_LIMIT + ' 次</p></section>' +
      sectionsHTML('test') +
      '<div class="submit-bar"><p class="muted" id="submitHint"></p>' +
      '<button class="btn btn-primary btn-block" id="submitBtn" type="button">交卷</button></div>';
    updateProgress();
    bindTest();
  }

  function bindTest() {
    app.onclick = function (e) {
      var opt = e.target.closest('.opt[data-q]');
      if (opt) {
        var qid = opt.getAttribute('data-q');
        state.answers[qid] = opt.getAttribute('data-k');
        save();
        var box = opt.parentNode;
        Array.prototype.forEach.call(box.children, function (b) { b.classList.toggle('picked', b === opt); });
        updateProgress();
        return;
      }
      var pb = e.target.closest('.play[data-play]');
      if (pb) { onPlay(pb.getAttribute('data-play'), 'test'); return; }
      if (e.target.id === 'submitBtn') onSubmit();
    };
  }

  // ---------- 錯因 ----------
  function optOf(q, key) {
    for (var i = 0; i < q.options.length; i++) if (q.options[i].key === key) return q.options[i];
    return null;
  }
  function trapOf(q, ans) {
    if (!ans) return '未作答';
    var o = optOf(q, ans);
    return (o && o.trap) || '其他';
  }

  // ---------- 播放 ----------
  function findQ(qid) { for (var i = 0; i < QUESTIONS.length; i++) if (QUESTIONS[i]._id === qid) return QUESTIONS[i]; }

  function setButtonsBusy(busy, activeId) {
    Array.prototype.forEach.call(app.querySelectorAll('.play[data-play]'), function (b) {
      var id = b.getAttribute('data-play');
      if (busy) {
        b.disabled = true;
        if (id === activeId) {
          b.classList.add('playing');
          b.querySelector('.play-icon').innerHTML = '<span class="bars"><i></i><i></i><i></i></span>';
          b.querySelector('.play-label').textContent = '播放中…';
        }
      }
    });
  }

  function refreshPlayer(qid, mode) {
    var q = findQ(qid);
    var head = document.querySelector('#' + qid + ' .q-head');
    if (head) {
      var old = head.querySelector('.play');
      var tmp = document.createElement('div');
      tmp.innerHTML = playerHTML(q, mode);
      head.replaceChild(tmp.firstChild, old);
    }
    // 其他題恢復可按（用完次數的維持鎖定）
    Array.prototype.forEach.call(app.querySelectorAll('.play[data-play]'), function (b) {
      var id = b.getAttribute('data-play');
      if (id === qid) return;
      b.disabled = mode === 'test' && (state.plays[id] || 0) >= PLAY_LIMIT;
    });
  }

  function onPlay(qid, mode) {
    if (player.busy) return;
    var q = findQ(qid);
    if (mode === 'test' && (state.plays[qid] || 0) >= PLAY_LIMIT) return;
    player.busy = true;
    player.qid = qid;
    setButtonsBusy(true, qid);
    var counted = false;
    function onStart() {
      if (counted || mode !== 'test') return;
      counted = true;
      state.plays[qid] = (state.plays[qid] || 0) + 1;
      save();
    }
    function onDone(errMsg) {
      player.busy = false;
      player.stop = null;
      refreshPlayer(qid, mode);
      if (errMsg) toast(errMsg);
    }
    if (q.audio) playAudio(q, onStart, onDone);
    else if (q.tts) { onStart(); speak(q.tts, onDone); }
    else onDone('這題沒有設定音檔。');
  }

  function playAudio(q, onStart, onDone) {
    var a = new Audio(base + q.audio);
    a.preload = 'auto';
    var start = Number(q.start) || 0;
    var end = q.end != null ? Number(q.end) : null;
    var finished = false;
    function finish(err) {
      if (finished) return;
      finished = true;
      try { a.pause(); } catch (e) {}
      a.src = '';
      onDone(err);
    }
    a.addEventListener('playing', onStart);
    a.addEventListener('ended', function () { finish(); });
    a.addEventListener('error', function () { finish('音檔載入失敗，這次不扣播放次數，請再按一次。'); });
    if (end != null) {
      a.addEventListener('timeupdate', function () { if (a.currentTime >= end) finish(); });
    }
    // 不讓使用者用媒體鍵暫停後繼續拖延：暫停即視為播完
    a.addEventListener('pause', function () { if (!finished && !a.ended) finish(); });
    player.stop = function () { finish(); };
    function go() {
      var p = a.play();
      if (p && p.catch) p.catch(function () { finish('瀏覽器擋住了播放，這次不扣次數，請再按一次。'); });
    }
    if (start > 0) {
      a.addEventListener('loadedmetadata', function () { a.currentTime = start; go(); }, { once: true });
      a.load();
    } else go();
  }

  // 語音合成（示範題組或沒有音檔時用）
  var voiceCache = null;
  function pickVoices() {
    if (voiceCache) return voiceCache;
    var vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
    var en = vs.filter(function (v) { return /^en[-_]US/i.test(v.lang); });
    if (!en.length) en = vs.filter(function (v) { return /^en/i.test(v.lang); });
    var female = en.filter(function (v) { return /female|samantha|zira|jenny|aria|google us english/i.test(v.name); })[0];
    var male = en.filter(function (v) { return /male|david|guy|daniel|alex|fred/i.test(v.name) && !/female/i.test(v.name); })[0];
    voiceCache = { W: female || en[0] || null, M: male || en[1] || en[0] || null, N: en[0] || null };
    if (!en.length) voiceCache = null;
    return voiceCache || { W: null, M: null, N: null };
  }
  if (window.speechSynthesis) speechSynthesis.onvoiceschanged = function () { voiceCache = null; };

  function speak(lines, onDone) {
    if (!window.speechSynthesis) { onDone('這個瀏覽器不支援語音朗讀。'); return; }
    if (typeof lines === 'string') lines = [{ who: 'N', text: lines }];
    var voices = pickVoices();
    var i = 0, stopped = false;
    speechSynthesis.cancel();
    player.stop = function () { stopped = true; speechSynthesis.cancel(); onDone(); };
    (function next() {
      if (stopped) return;
      if (i >= lines.length) { onDone(); return; }
      var line = lines[i++];
      var u = new SpeechSynthesisUtterance(line.text);
      u.lang = 'en-US';
      u.rate = 0.9;
      var v = voices[line.who] || voices.N;
      if (v) u.voice = v;
      if (!v && line.who === 'M') u.pitch = 0.8;
      u.onend = function () { setTimeout(next, 450); };
      u.onerror = function () { setTimeout(next, 100); };
      speechSynthesis.speak(u);
    })();
  }

  // ---------- 3. 交卷 ----------
  function onSubmit() {
    if (player.busy) { toast('請等音檔播完再交卷。'); return; }
    var done = updateProgress();
    var left = QUESTIONS.length - done;
    var msg = left > 0 ? '還有 ' + left + ' 題沒作答，確定要交卷嗎？' : '確定要交卷嗎？交卷後就不能修改答案。';
    confirmBox(msg, function () {
      var correct = 0;
      var detail = QUESTIONS.map(function (q) {
        var a = state.answers[q._id] || '';
        var ok = a === q.answer;
        if (ok) correct++;
        return { no: q._no, answer: a, key: q.answer, ok: ok };
      });
      state.submitted = true;
      state.submittedAt = Date.now();
      state.result = { correct: correct, total: QUESTIONS.length, detail: detail };
      save();
      sendResult();
      renderResult();
      window.scrollTo(0, 0);
    });
  }

  function sendResult() {
    if (!cfg.SHEET_ENDPOINT) { state.sendStatus = 'off'; save(); return; }
    var r = state.result;
    var payload = {
      type: 'result',
      setId: setId,
      setTitle: SET.title,
      cls: state.student.cls,
      seat: state.student.seat,
      name: state.student.name,
      correct: r.correct,
      total: r.total,
      score: Math.round(r.correct / r.total * 100),
      attempt: state.attempt || 1,
      seconds: Math.round((state.submittedAt - state.startedAt) / 1000),
      submittedAt: new Date(state.submittedAt).toISOString(),
      answers: r.detail.map(function (d) { return d.answer; }),
      keys: r.detail.map(function (d) { return d.key; }),
      wrong: QUESTIONS.filter(function (q) { return state.answers[q._id] !== q.answer; }).map(function (q) {
        return { no: q._no, answer: state.answers[q._id] || '', key: q.answer, skill: q.skill || '', trap: trapOf(q, state.answers[q._id]) };
      })
    };
    state.sendStatus = 'sending';
    save();
    post(payload).then(function () {
      state.sendStatus = 'sent'; save(); updateSendStatus();
    }, function () {
      var q = store.get('lp:pending') || [];
      q.push(payload);
      store.set('lp:pending', q);
      state.sendStatus = 'pending'; save(); updateSendStatus();
    });
  }

  function sendReflections() {
    var refl = state.reflections || {};
    var items = QUESTIONS.filter(function (q) { return refl[q._id]; }).map(function (q) {
      return { no: q._no, reason: refl[q._id] };
    });
    if (!items.length) { toast('請先替錯題勾選原因。'); return; }
    if (!cfg.SHEET_ENDPOINT) {
      state.reflectSent = JSON.stringify(refl); save(); updateReflectBar(); toast('已記錄（目前未設定成績回傳）。');
      return;
    }
    var payload = {
      type: 'reflect', setId: setId, cls: state.student.cls, seat: state.student.seat,
      name: state.student.name, attempt: state.attempt || 1, items: items
    };
    var snapshot = JSON.stringify(refl);
    post(payload).then(function () {
      state.reflectSent = snapshot; save(); updateReflectBar(); toast('✓ 錯因自評已送給老師');
    }, function () {
      var q = store.get('lp:pending') || [];
      q.push(payload);
      store.set('lp:pending', q);
      state.reflectSent = snapshot; save(); updateReflectBar();
      toast('網路不穩，下次開啟網站時會自動補送。');
    });
  }

  function post(payload) {
    // Apps Script 不回 CORS 標頭，用 no-cors + text/plain 送出（無法讀回應，網路成功即視為送達）
    return fetch(cfg.SHEET_ENDPOINT, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
  }

  function flushPending() {
    if (!cfg.SHEET_ENDPOINT) return;
    var q = store.get('lp:pending') || [];
    if (!q.length) return;
    store.del('lp:pending');
    q.forEach(function (p) {
      post(p).catch(function () {
        var again = store.get('lp:pending') || [];
        again.push(p);
        store.set('lp:pending', again);
      });
    });
  }

  function sendStatusText() {
    switch (state.sendStatus) {
      case 'sent': return '✓ 成績已送給老師';
      case 'sending': return '成績傳送中…';
      case 'pending': return '⚠ 成績暫時無法送出（網路問題），下次開啟網站時會自動補送';
      default: return '';
    }
  }
  function updateSendStatus() {
    var el = document.getElementById('sendStatus');
    if (el) el.textContent = sendStatusText();
  }

  // ---------- 4. 結果 ----------
  function renderResult() {
    progressEl.hidden = true;
    var r = state.result;
    var pct = Math.round(r.correct / r.total * 100);
    var stu = state.student;
    app.innerHTML =
      '<section class="card result">' +
      '<p class="eyebrow">' + esc(SET.title) + '</p>' +
      '<div class="score"><span class="score-num">' + r.correct + '</span><span class="score-den">/ ' + r.total + '</span></div>' +
      '<p class="score-pct">答對率 ' + pct + '%</p>' +
      '<p class="muted">' + esc(stu.cls) + ' 班 ' + esc(stu.seat) + ' 號 ' + esc(stu.name) + '</p>' +
      '<p class="send-status" id="sendStatus">' + esc(sendStatusText()) + '</p>' +
      '<div class="grid-map">' + r.detail.map(function (d) {
        return '<a href="#q' + d.no + '" class="' + (d.ok ? 'ok' : 'bad') + '">' + d.no + '</a>';
      }).join('') + '</div>' +
      '<div class="result-actions">' +
      (ALLOW_RETAKE ? '<button class="btn" id="retakeBtn" type="button">重新作答</button>' : '') +
      '<a class="btn" href="index.html">回題組列表</a></div>' +
      '</section>' +
      analysisHTML() +
      '<p class="muted center">以下為詳解，送出後可以無限次重聽。</p>' +
      sectionsHTML('review') +
      reflectBarHTML();
    updateReflectBar();

    app.onclick = function (e) {
      var pb = e.target.closest('.play[data-play]');
      if (pb) { onPlay(pb.getAttribute('data-play'), 'review'); return; }
      var chip = e.target.closest('.chip[data-reflect]');
      if (chip) {
        var qid = chip.getAttribute('data-reflect');
        var r = chip.getAttribute('data-r');
        state.reflections = state.reflections || {};
        if (state.reflections[qid] === r) delete state.reflections[qid];
        else state.reflections[qid] = r;
        save();
        Array.prototype.forEach.call(chip.parentNode.children, function (c) {
          c.classList.toggle('on', state.reflections[qid] === c.getAttribute('data-r'));
        });
        updateReflectBar();
        return;
      }
      if (e.target.id === 'reflectBtn') { sendReflections(); return; }
      if (e.target.id === 'retakeBtn') {
        confirmBox('重新作答會清除這次的答案（已送出的成績仍會保留在老師那邊），確定嗎？', function () {
          state = {
            student: state.student, answers: {}, plays: {}, startedAt: Date.now(),
            submitted: false, attempt: (state.attempt || 1) + 1
          };
          save();
          renderTest();
          window.scrollTo(0, 0);
        });
      }
    };
  }

  function wrongQuestions() {
    return QUESTIONS.filter(function (q) { return state.answers[q._id] !== q.answer; });
  }

  function barRows(rows, max, cls) {
    return rows.map(function (r) {
      var w = max ? Math.max(6, Math.round(r.value / max * 100)) : 0;
      return '<div class="bar-row"><span class="bar-label">' + esc(r.label) + '</span>' +
        '<span class="bar-track"><span class="bar-fill ' + (r.cls || cls || '') + '" style="width:' + w + '%"></span></span>' +
        '<span class="bar-val">' + esc(r.text) + '</span></div>';
    }).join('');
  }

  function analysisHTML() {
    var wrong = wrongQuestions();
    if (!wrong.length) {
      return '<section class="card analysis"><h2>錯因分析</h2><p class="all-right">🎉 全部答對，沒有錯題！</p></section>';
    }
    // 錯因類型統計
    var trapCount = {}, trapQs = {};
    wrong.forEach(function (q) {
      var t = trapOf(q, state.answers[q._id]);
      trapCount[t] = (trapCount[t] || 0) + 1;
      (trapQs[t] = trapQs[t] || []).push(q._no);
    });
    var traps = Object.keys(trapCount).sort(function (a, b) { return trapCount[b] - trapCount[a]; });
    var maxT = trapCount[traps[0]];
    var trapRows = traps.map(function (t) {
      return { label: t, value: trapCount[t], text: trapCount[t] + ' 題' };
    });
    var tips = traps.filter(function (t) { return TRAP_TIPS[t]; }).slice(0, 3).map(function (t) {
      return '<li><b>' + esc(t) + '</b>（第 ' + trapQs[t].join('、') + ' 題）<br>' + esc(TRAP_TIPS[t]) + '</li>';
    }).join('');

    // 考點答對率
    var skillStat = {}, order = [];
    QUESTIONS.forEach(function (q) {
      var k = q.skill || (SET.sections[q._sec] && SET.sections[q._sec].title) || '其他';
      if (!skillStat[k]) { skillStat[k] = { ok: 0, all: 0 }; order.push(k); }
      skillStat[k].all++;
      if (state.answers[q._id] === q.answer) skillStat[k].ok++;
    });
    var skillRows = order.map(function (k) {
      var s = skillStat[k], p = s.ok / s.all;
      return { label: k, value: p, text: s.ok + '/' + s.all, cls: p >= .8 ? 'good' : p >= .5 ? 'mid' : 'low' };
    });

    return '<section class="card analysis"><h2>錯因分析</h2>' +
      '<h3>你最常掉進的陷阱</h3><div class="bars-list">' + barRows(trapRows, maxT, 'trap') + '</div>' +
      (tips ? '<h3>建議加強</h3><ul class="tips">' + tips + '</ul>' : '') +
      '<h3>各考點答對情形</h3><div class="bars-list">' + barRows(skillRows, 1) + '</div>' +
      (REFLECT_OPTIONS.length ? '<p class="muted small">往下看每題錯題，替自己勾選錯誤原因，最後按「送出錯因自評」。</p>' : '') +
      '</section>';
  }

  function reflectBarHTML() {
    if (!REFLECT_OPTIONS.length || !wrongQuestions().length) return '';
    return '<div class="reflect-bar card"><p id="reflectInfo"></p>' +
      '<button class="btn btn-primary btn-block" id="reflectBtn" type="button">送出錯因自評</button></div>';
  }

  function updateReflectBar() {
    var info = document.getElementById('reflectInfo');
    var btn = document.getElementById('reflectBtn');
    if (!info || !btn) return;
    var wrong = wrongQuestions();
    var refl = state.reflections || {};
    var done = wrong.filter(function (q) { return refl[q._id]; }).length;
    var sent = state.reflectSent && state.reflectSent === JSON.stringify(refl);
    info.textContent = '錯題自評：已勾選 ' + done + ' / ' + wrong.length + ' 題' + (sent ? '　✓ 已送出' : '');
    btn.disabled = sent || done === 0;
    btn.textContent = sent ? '已送出' : (state.reflectSent ? '更新錯因自評' : '送出錯因自評');
  }

  // ---------- 對話框與提示 ----------
  function confirmBox(msg, onYes) {
    var wrap = document.createElement('div');
    wrap.className = 'modal';
    wrap.innerHTML = '<div class="modal-box" role="dialog" aria-modal="true"><p>' + esc(msg) + '</p>' +
      '<div class="modal-actions"><button class="btn" type="button" data-x="no">取消</button>' +
      '<button class="btn btn-primary" type="button" data-x="yes">確定</button></div></div>';
    document.body.appendChild(wrap);
    wrap.onclick = function (e) {
      var x = e.target.getAttribute('data-x');
      if (x || e.target === wrap) {
        document.body.removeChild(wrap);
        if (x === 'yes') onYes();
      }
    };
  }
  var toastTimer;
  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 3200);
  }

  // 離開頁面時停止播放（避免背景繼續播）
  window.addEventListener('pagehide', function () { if (player.stop) player.stop(); });
})();
