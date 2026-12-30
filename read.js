// 「相手を読む」パネル＋ホーム訴求（既存の進捗・回答保存・音声モードには触れず、UIだけを追加する）
// 考え方：提案の話に入る前に、決める人・払う人・相手の不安を確かめ、一問だけ聞いて、黙って待つ。
(function () {
  'use strict';
  var KEY = 'rapport-read-v1';
  var silenceTimer = null;
  var panelAudio = null;

  var CANDIDATES = [
    'いまのやり方で、一つだけ変えられるとしたら、どこを変えたいですか？',
    '決めたあとに「やっぱり違った」となるとしたら、どんな場面が浮かびますか？',
    '今日の話の中で、一番引っかかっているのはどのあたりですか？'
  ];

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function save(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
  }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>\"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // ホーム：差別化訴求（相手を読むだけでなく、選ばれる対話と終盤4場面の順番まで）
  function injectHome() {
    var hero = document.querySelector('.hero');
    if (!hero || document.querySelector('.home-diff')) return;
    var sec = document.createElement('section');
    sec.className = 'card home-diff';
    sec.innerHTML =
      '<div class="eyebrow">このトレーニングの違い</div>' +
      '<h2>相手を読むところで終わらせない。売り込まずに選ばれる対話まで。</h2>' +
      '<p>毎日のレッスンは、まず「決めるのは誰か」「払うのは誰か」「相手が一番恐れていることは何か」を確かめ、提案の話に入る前に一問だけ聞いて、黙って待つ練習から始まります。</p>' +
      '<p>そのうえで、終盤の4場面——提案の切り出し、価格の見せ方、持ち帰りへの返し方、別れ際の一言——を順番に身につけます。読む力と、選ばれる伝え方。その両方を1日10分で磨く30日間です。</p>';
    hero.parentNode.insertBefore(sec, hero.nextSibling);
  }

  function dayId(wrap) {
    var pill = wrap.querySelector('.lesson-meta .pill');
    var m = pill && pill.textContent.match(/DAY\s*(\d+)/);
    return m ? String(parseInt(m[1], 10)) : '';
  }

  function fieldHTML(name, label, hint, value) {
    return '<div class="read-field">' +
      '<label class="field-label" for="read-' + name + '">' + label + '</label>' +
      '<p class="small muted read-hint">' + hint + '</p>' +
      '<textarea id="read-' + name + '" data-read-field="' + name + '" maxlength="1000" placeholder="今日のシチュエーションに当てはめて書く">' + esc(value) + '</textarea>' +
      '</div>';
  }

  function injectPanel() {
    var wrap = document.querySelector('.lesson-wrap');
    if (!wrap || wrap.querySelector('.done-banner') || wrap.querySelector('.read-panel')) return;
    var id = dayId(wrap);
    if (!id) return;
    var data = load();
    var rec = data[id] || {};
    var panel = document.createElement('section');
    panel.className = 'card read-panel';
    panel.dataset.day = id;
    panel.innerHTML =
      '<div class="eyebrow">レッスンの前に</div>' +
      '<h2>相手を読む</h2>' +
      '<p class="muted">提案の話に入る前に、今日の相手を確かめましょう。分からないところは「分からない」と書いて大丈夫です。そこが、次に聞くべきことです。</p>' +
      fieldHTML('decider', '決めるのは誰か', '目の前の相手が、その場で決められる人かどうか。', rec.decider) +
      fieldHTML('payer', '払うのは誰か', '決める人と払う人が違う場合は、その人の顔も思い浮かべて。', rec.payer) +
      fieldHTML('fear', '相手が一番恐れていることは何か', 'お金のことだけとは限りません。失敗、周りの目、手間、後悔。', rec.fear) +
      '<div class="read-field">' +
      '<span class="field-label">今日の一問</span>' +
      '<p class="small muted read-hint">提案の話に入る前に聞く一問を、候補から選ぶか、自分の言葉で書いてください。</p>' +
      '<div class="read-candidates">' +
      CANDIDATES.map(function (c, i) {
        var on = rec.question === c;
        return '<button type="button" class="read-candidate' + (on ? ' selected' : '') + '" data-read-candidate="' + i + '" aria-pressed="' + on + '">' + esc(c) + '</button>';
      }).join('') +
      '</div>' +
      '<textarea id="read-question" data-read-field="question" maxlength="1000" placeholder="自分の言葉で一問を書く">' + esc(rec.question) + '</textarea>' +
      '</div>' +
      '<div class="read-silence">' +
      '<div><strong>黙って待つ練習</strong><p class="small muted read-hint">一問を聞いたら、すぐに補足しない。5秒だけ黙って、相手の言葉を待ちます。</p></div>' +
      '<div class="read-silence-actions">' +
      '<button type="button" class="btn secondary sm voice-btn" data-read-silence>5秒、黙って待つ</button>' +
      '<span class="read-silence-status" aria-live="polite"></span>' +
      '</div></div>' +
      '<div class="read-listen voice-field read-voice">' +
      '<button type="button" class="btn secondary sm voice-btn" data-read-listen>🔊 このパネルの案内を聞く</button>' +
      '<span class="read-listen-status" aria-live="polite"></span>' +
      '</div>';
    var scenario = wrap.querySelector('.scenario');
    if (scenario && scenario.nextSibling) wrap.insertBefore(panel, scenario.nextSibling);
    else wrap.appendChild(panel);
  }

  function inject() { injectHome(); injectPanel(); }

  function updateRec(panel, name, value) {
    var data = load();
    var id = panel.dataset.day;
    if (!data[id]) data[id] = {};
    data[id][name] = value;
    save(data);
  }

  document.addEventListener('input', function (e) {
    var x = e.target;
    if (!x.dataset || !x.dataset.readField) return;
    var panel = x.closest('.read-panel');
    if (!panel) return;
    updateRec(panel, x.dataset.readField, x.value);
    if (x.dataset.readField === 'question') {
      panel.querySelectorAll('[data-read-candidate]').forEach(function (b) {
        var on = CANDIDATES[Number(b.dataset.readCandidate)] === x.value;
        b.classList.toggle('selected', on);
        b.setAttribute('aria-pressed', String(on));
      });
    }
  });

  function startSilence(btn) {
    var panel = btn.closest('.read-panel');
    var status = panel && panel.querySelector('.read-silence-status');
    if (silenceTimer) clearInterval(silenceTimer);
    var remain = 5;
    btn.disabled = true;
    if (status) status.textContent = '黙って待つ… あと' + remain + '秒';
    silenceTimer = setInterval(function () {
      remain--;
      if (remain > 0) {
        if (status) status.textContent = '黙って待つ… あと' + remain + '秒';
      } else {
        clearInterval(silenceTimer);
        silenceTimer = null;
        btn.disabled = false;
        if (status) status.textContent = '完了。相手の言葉を待ち切れました。';
      }
    }, 1000);
  }

  function listenPanel(btn) {
    var panel = btn.closest('.read-panel');
    var status = panel && panel.querySelector('.read-listen-status');
    if (panelAudio) { try { panelAudio.pause(); } catch (e) {} panelAudio = null; }
    panelAudio = new Audio('audio/read-panel.mp3');
    if (status) status.textContent = '読み上げを開始しています…';
    panelAudio.onplaying = function () { if (status) status.textContent = '読み上げ中です…'; };
    panelAudio.onended = function () { if (status) status.textContent = '読み上げが終わりました。'; };
    panelAudio.onerror = function () {
      if (status) status.textContent = '音声ファイルを再生できませんでした。テキストでご確認ください。';
    };
    var pr = panelAudio.play();
    if (pr && pr.catch) pr.catch(function () {
      if (status) status.textContent = '再生を開始できませんでした。マナーモードを解除し、音量を上げてからもう一度押してください。';
    });
  }

  document.addEventListener('click', function (e) {
    var cand = e.target.closest('[data-read-candidate]');
    if (cand) {
      var panel = cand.closest('.read-panel');
      var text = CANDIDATES[Number(cand.dataset.readCandidate)];
      var field = document.getElementById('read-question');
      if (field) {
        field.value = text;
        field.dispatchEvent(new Event('input', { bubbles: true }));
      }
      return;
    }
    var silenceBtn = e.target.closest('[data-read-silence]');
    if (silenceBtn && !silenceBtn.disabled) { startSilence(silenceBtn); return; }
    var listenBtn = e.target.closest('[data-read-listen]');
    if (listenBtn && !listenBtn.disabled) { listenPanel(listenBtn); return; }
  });

  window.addEventListener('hashchange', function () {
    if (silenceTimer) { clearInterval(silenceTimer); silenceTimer = null; }
    if (panelAudio) { try { panelAudio.pause(); } catch (e) {} panelAudio = null; }
  });

  var app = document.getElementById('app');
  if (app) new MutationObserver(function () { inject(); }).observe(app, { childList: true, subtree: true });
  inject();
})();
