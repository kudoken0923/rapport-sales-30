// 使いやすさ改善レイヤー（既存の進捗・回答保存・音声・Day別パネルには触れず、表示と導線だけを整える）
(function () {
  'use strict';

  function loadJSON(key) {
    try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { return {}; }
  }
  function progress() { return loadJSON('rapport.sales.training.v1'); }
  function readData() { return loadJSON('rapport-read-v1'); }
  function completedIds() {
    var rec = progress().records || {};
    return Object.keys(rec).filter(function (id) { return rec[id] && rec[id].history && rec[id].history.length; }).map(Number);
  }
  function nextDay() {
    var done = completedIds();
    for (var i = 1; i <= 30; i++) if (done.indexOf(i) === -1) return i;
    return null;
  }
  function draftOf(id) {
    var d = (progress().drafts || {})[id + '-first'];
    return d || null;
  }
  function hasRead(id) {
    var r = readData()[id] || {};
    return !!(r.decider || r.payer || r.fear || r.question);
  }
  function inProgress(id) {
    var d = draftOf(id);
    return !!((d && (d.answer || d.rewrite || d.reflection || (d.step && d.step > 1))) || hasRead(id));
  }

  // ホーム：訴求カードを統計の下へ移し、続きがある場合はCTAを「続きから」に
  function fixHome() {
    var hero = document.querySelector('.hero');
    if (!hero) return;
    var diff = document.querySelector('.home-diff');
    var stats = document.querySelector('.stats');
    if (diff && stats && !diff.dataset.uxMoved) {
      diff.dataset.uxMoved = '1';
      stats.parentNode.insertBefore(diff, stats.nextSibling);
      var p = diff.querySelectorAll('p');
      if (p.length > 1) p[1].style.display = 'none';
    }
    var cta = hero.querySelector('[data-nav]');
    var next = nextDay();
    if (cta && next && inProgress(next) && !cta.dataset.uxResume) {
      cta.dataset.uxResume = '1';
      var d = draftOf(next);
      var step = d && d.step ? d.step : 1;
      cta.textContent = 'DAY ' + ('0' + next).slice(-2) + ' の続きから再開する（ステップ' + step + '）';
      var label = hero.querySelector('.hero-label');
      if (label) label.textContent = '途中まで進んでいます · DAY ' + ('0' + next).slice(-2);
    }
  }

  // コース：相手を読むパネルだけ書いた場合も「途中再開」と表示
  function fixCourse() {
    document.querySelectorAll('.day-card').forEach(function (card) {
      if (card.dataset.uxCourse) return;
      card.dataset.uxCourse = '1';
      var m = (card.getAttribute('data-nav') || '').match(/lesson\/(\d+)/);
      if (!m) return;
      var id = Number(m[1]);
      var status = card.querySelector('.status');
      if (status && !card.classList.contains('done') && inProgress(id)) status.textContent = '途中再開';
    });
  }

  // レッスン：パネルの重さを減らす（任意表示、決める／払うは折りたたみ、沈黙タイマーは回答の後へ）
  function fixLesson() {
    var wrap = document.querySelector('.lesson-wrap');
    if (!wrap) return;
    var panel = wrap.querySelector('.read-panel:not(.read-reflect)');
    if (panel && !panel.dataset.uxPanel) {
      panel.dataset.uxPanel = '1';
      var h2 = panel.querySelector('h2');
      if (h2 && !panel.querySelector('.ux-optional')) {
        var tag = document.createElement('span');
        tag.className = 'ux-optional';
        tag.textContent = '任意 · 目安2分';
        h2.appendChild(tag);
      }
      var intro = panel.querySelector('p.muted');
      if (intro) intro.textContent = '全部埋めなくて大丈夫です。恐れと今日の一問を1つずつ選ぶだけでも、切り返しの質が変わります。分からないところは飛ばしてください。';
      // 決める／払うの2欄を折りたたみへ（相手像でほぼ分かるため、書くのは任意）
      var decider = panel.querySelector('#read-decider');
      var payer = panel.querySelector('#read-payer');
      if (decider && payer) {
        var details = document.createElement('details');
        details.className = 'ux-details';
        var summary = document.createElement('summary');
        summary.textContent = '決める人・払う人をメモする（任意）';
        details.appendChild(summary);
        var df = decider.closest('.read-field');
        var pf = payer.closest('.read-field');
        df.parentNode.insertBefore(details, df);
        details.appendChild(df);
        details.appendChild(pf);
        if (decider.value || payer.value) details.open = true;
      }
      // 沈黙タイマーは「商談で使う練習」として回答カードの後へ
      var silence = panel.querySelector('.read-silence');
      var answerCard = wrap.querySelector('#answer');
      if (silence && answerCard) {
        var card = answerCard.closest('.card');
        if (card && card.parentNode) {
          var holder = document.createElement('section');
          holder.className = 'card';
          holder.innerHTML = '<h2>商談で使う練習<span class="ux-optional">任意</span></h2>';
          holder.appendChild(silence);
          card.parentNode.insertBefore(holder, card.nextSibling);
        }
      }
    }
    // ステップ2・3の振り返りは折りたたみ（必要な時だけ開く）
    var reflect = wrap.querySelector('.read-reflect:not(.read-done)');
    if (reflect && !reflect.dataset.uxReflect) {
      reflect.dataset.uxReflect = '1';
      var details2 = document.createElement('details');
      details2.className = 'ux-details';
      var summary2 = document.createElement('summary');
      var rh2 = reflect.querySelector('h2');
      summary2.textContent = '相手を読む・振り返り（' + (rh2 ? rh2.textContent.replace(/で、あなたが読んだ相手$/, '') : '') + '）';
      details2.appendChild(summary2);
      Array.prototype.slice.call(reflect.childNodes).forEach(function (n) { details2.appendChild(n); });
      reflect.appendChild(details2);
      reflect.classList.add('ux-collapsed');
    }
    // 音声ガイドを短く、聞くボタンの対象を明確に
    var guide = wrap.querySelector('.voice-guide');
    if (guide && !guide.dataset.uxGuide) {
      guide.dataset.uxGuide = '1';
      guide.textContent = '「聞く」でこのステップの内容を読み上げます。答えは下の回答欄に書いてください。';
    }
    var listen = wrap.querySelector('[data-voice="listen"]');
    if (listen && !listen.dataset.uxListen) {
      listen.dataset.uxListen = '1';
      listen.textContent = '🔊 このステップを聞く';
    }
    var timerBtn = document.getElementById('timer-toggle');
    if (timerBtn && !timerBtn.dataset.uxTimer) {
      timerBtn.dataset.uxTimer = '1';
      timerBtn.title = '任意です。押さなくても進められます';
    }
  }

  // 完了画面：次のDAYへ直接進めるように
  function fixDone() {
    var wrap = document.querySelector('.lesson-wrap');
    if (!wrap || !wrap.querySelector('.done-banner')) return;
    var next = nextDay();
    wrap.querySelectorAll('.actionbar [data-nav="course"]').forEach(function (b) {
      if (b.dataset.uxDone) return;
      b.dataset.uxDone = '1';
      if (next) {
        b.setAttribute('data-nav', 'lesson/' + next);
        b.textContent = '次のDAY ' + ('0' + next).slice(-2) + ' へ進む';
      }
    });
  }

  // 記録画面：自己評価の意味を明確に
  function fixJournal() {
    document.querySelectorAll('h2').forEach(function (h) {
      if (h.textContent === 'テーマ別の自己評価' && !h.dataset.uxJournal) {
        h.dataset.uxJournal = '1';
        h.textContent = 'テーマ別のチェック達成率';
      }
    });
  }

  // トップバー：モバイルでも記録・設定へ、復習バッジをモバイルナビにも
  function fixChrome() {
    var topbar = document.querySelector('.topbar');
    if (topbar && !topbar.querySelector('.ux-settings-btn')) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ux-settings-btn';
      btn.textContent = '記録・設定';
      btn.setAttribute('data-nav', 'settings');
      topbar.appendChild(btn);
    }
    var reviewBtn = document.querySelector('.mobile-nav [data-nav="review"]');
    if (reviewBtn && !reviewBtn.querySelector('.ux-badge')) {
      var rec = progress().records || {};
      var today = new Date();
      var ds = [today.getFullYear(), ('0' + (today.getMonth() + 1)).slice(-2), ('0' + today.getDate()).slice(-2)].join('-');
      var due = Object.keys(rec).filter(function (id) {
        return rec[id] && rec[id].history && rec[id].history.length && rec[id].due <= ds;
      }).length;
      if (due) {
        var badge = document.createElement('span');
        badge.className = 'ux-badge';
        badge.textContent = due;
        reviewBtn.appendChild(badge);
      }
    }
  }

  function apply() {
    fixChrome();
    fixHome();
    fixCourse();
    fixLesson();
    fixDone();
    fixJournal();
  }

  var app = document.getElementById('app');
  if (app) new MutationObserver(apply).observe(app, { childList: true, subtree: true });
  window.addEventListener('hashchange', function () { setTimeout(apply, 0); });
  apply();
})();
