// 音声で会話しながら学ぶモード（既存の進捗・回答保存には触れず、UIだけを追加する）
// iOS Safari対策: タップ直下で同期的にspeakする／長文は文単位に分割してキュー再生する／
// voiceschangedで日本語ボイスを拾う／utteranceへの参照を保持する（GCで無音になる問題の回避）
(function () {
  'use strict';
  var Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  var canSpeak = 'speechSynthesis' in window;
  var mode = 'text';
  try { if (localStorage.getItem('rapport-learn-mode') === 'voice') mode = 'voice'; } catch (e) {}
  var recognition = null;
  var listening = false;
  var jaVoice = null;
  var utterances = [];
  var speakGen = 0;
  var primed = false;
  var audioEl = null;
  var recogTimer = null;
  var lastInterimAt = 0;

  function pickVoice() {
    if (!canSpeak) return;
    var voices = window.speechSynthesis.getVoices() || [];
    jaVoice = voices.filter(function (v) { return v.lang && v.lang.replace('_', '-').indexOf('ja') === 0; })[0] || null;
  }
  if (canSpeak) {
    pickVoice();
    window.speechSynthesis.addEventListener('voiceschanged', pickVoice);
  }

  function statusEl() { return document.querySelector('.voice-status'); }
  function setStatus(msg) { var el = statusEl(); if (el) el.textContent = msg || ''; }
  function stopBtn() { return document.querySelector('[data-voice="stop"]'); }
  function setStopEnabled(on) { var b = stopBtn(); if (b) b.disabled = !on; }

  function unsupportedMsg() {
    if (!Recognition && !canSpeak) return 'このブラウザでは音声入力・読み上げに対応していません。テキスト入力をご利用ください。';
    if (!Recognition) return 'このブラウザでは音声入力に対応していません。テキスト入力をご利用ください（「聞く」の読み上げは使えます）。';
    if (!canSpeak) return 'このブラウザでは読み上げに対応していません。テキストで内容をご確認ください（「話す」は使えます）。';
    return '';
  }

  function stopAll(quiet) {
    speakGen++;
    utterances = [];
    if (canSpeak) window.speechSynthesis.cancel();
    if (audioEl) { try { audioEl.pause(); audioEl.removeAttribute('src'); audioEl.load(); } catch (e) {} audioEl = null; }
    if (recogTimer) { clearTimeout(recogTimer); recogTimer = null; }
    if (recognition) { try { recognition.abort(); } catch (e) { try { recognition.stop(); } catch (e2) {} } recognition = null; }
    listening = false;
    setStopEnabled(false);
    if (!quiet) setStatus('停止しました。');
  }

  function speakText() {
    var wrap = document.querySelector('.lesson-wrap');
    if (!wrap) return '';
    var clone = wrap.cloneNode(true);
    clone.querySelectorAll('.voice-bar,.voice-field,.read-panel,.home-diff,.lesson-head,.step-bar,.actionbar,.count,.rating,.rating-labels,textarea,button,input').forEach(function (n) { n.remove(); });
    return clone.textContent.replace(/\s+/g, ' ').trim();
  }

  // iOSでは長文を1つのutteranceで読むと無音・途中停止になりやすいので、文単位（最大約70字）に分割する
  function splitSentences(text) {
    var parts = text.match(/[^。！？!?]+[。！？!?]?/g) || [];
    var chunks = [];
    parts.forEach(function (part) {
      var s = part.trim();
      while (s.length > 70) {
        var cut = s.lastIndexOf('、', 70);
        if (cut < 20) cut = 70;
        chunks.push(s.slice(0, cut + 1));
        s = s.slice(cut + 1).trim();
      }
      if (s) chunks.push(s);
    });
    return chunks;
  }

  // 初回タップ（音声モード切替）時に無音の短いutteranceで音声エンジンを解錠する
  function primeSpeech() {
    if (!canSpeak || primed) return;
    primed = true;
    pickVoice();
    try {
      window.speechSynthesis.resume();
      var u = new SpeechSynthesisUtterance('。');
      u.lang = 'ja-JP';
      u.volume = 0;
      if (jaVoice) u.voice = jaVoice;
      utterances.push(u);
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  function audioSrc() {
    var wrap = document.querySelector('.lesson-wrap');
    if (!wrap) return '';
    if (wrap.querySelector('.done-banner')) return 'audio/done.mp3';
    var pill = wrap.querySelector('.lesson-meta .pill');
    var m = pill && pill.textContent.match(/DAY\s*(\d+)/);
    if (!m) return '';
    var units = wrap.querySelectorAll('.step-bar .step-unit');
    var step = 1;
    units.forEach(function (u, i) { if (u.classList.contains('active')) step = i + 1; });
    var day = ('0' + m[1]).slice(-2);
    return 'audio/day' + day + '-step' + step + '.mp3';
  }

  function listen() {
    var src = audioSrc();
    if (src) {
      stopAll(true);
      var gen = ++speakGen;
      audioEl = new Audio(src);
      audioEl.preload = 'auto';
      setStatus('読み上げを開始しています…');
      setStopEnabled(true);
      audioEl.onplaying = function () {
        if (gen !== speakGen) return;
        setStatus('読み上げ中です…「停止」で止められます。');
      };
      audioEl.onended = function () {
        if (gen !== speakGen) return;
        setStopEnabled(false);
        setStatus('読み上げが終わりました。「話す」で答えてみましょう。');
      };
      audioEl.onerror = function () {
        if (gen !== speakGen) return;
        audioEl = null;
        listenFallback();
      };
      var pr = audioEl.play();
      if (pr && pr.catch) pr.catch(function () {
        if (gen !== speakGen) return;
        setStopEnabled(false);
        setStatus('読み上げを開始できませんでした。iPhoneのマナーモードを解除し、音量を上げてから、もう一度「聞く」を押してください。');
      });
      return;
    }
    listenFallback();
  }

  function listenFallback() {
    if (!canSpeak) { setStatus(unsupportedMsg()); return; }
    var text = speakText();
    if (!text) { setStatus('読み上げる内容がありません。'); return; }
    var synth = window.speechSynthesis;
    var gen = ++speakGen;
    // ここから先はタップ直下で同期的に実行する（非同期を挟むとiOSでブロックされる）
    if (synth.speaking || synth.pending) synth.cancel();
    synth.resume();
    pickVoice();
    utterances = [];
    var chunks = splitSentences(text);
    var remaining = chunks.length;
    var started = false;
    setStatus('読み上げを開始しています…');
    setStopEnabled(true);
    chunks.forEach(function (chunk) {
      var u = new SpeechSynthesisUtterance(chunk);
      u.lang = 'ja-JP';
      u.rate = 0.95;
      u.pitch = 1;
      u.volume = 1;
      if (jaVoice) u.voice = jaVoice;
      u.onstart = function () {
        if (gen !== speakGen || started) return;
        started = true;
        setStatus('読み上げ中です…「停止」で止められます。');
      };
      u.onend = function () {
        if (gen !== speakGen) return;
        remaining--;
        if (remaining <= 0) {
          setStopEnabled(false);
          setStatus('読み上げが終わりました。「話す」で答えてみましょう。');
        }
      };
      u.onerror = function (ev) {
        if (gen !== speakGen) return;
        if (ev.error === 'canceled' || ev.error === 'interrupted') return;
        remaining--;
        setStopEnabled(false);
        setStatus('読み上げでエラーが発生しました（' + (ev.error || '不明') + '）。iPhoneのマナーモードを解除し、音量を上げてから、もう一度「聞く」を押してください。');
      };
      utterances.push(u);
      synth.speak(u);
    });
    // 無音のまま開始しない場合に、状態と対処法をユーザーへ伝える
    setTimeout(function () {
      if (gen === speakGen && !started && remaining > 0) {
        setStatus('読み上げが開始されませんでした。iPhoneのマナーモードを解除し、音量を上げてから、もう一度「聞く」を押してください。');
      }
    }, 2500);
  }

  function speakInto(fieldId) {
    if (listening) { setStatus('聞き取り中です…話してください（「停止」で終了）。'); return; }
    if (!Recognition) { setStatus(unsupportedMsg()); return; }
    var field = fieldId ? document.getElementById(fieldId) : document.querySelector('.lesson-wrap textarea[data-field]');
    if (!field) { setStatus('この画面には音声で入力する欄がありません。「聞く」で内容を確認しましょう。'); return; }
    stopAll(true);
    var rec;
    try { rec = new Recognition(); } catch (e) {
      setStatus('このブラウザでは音声入力に対応していません。テキスト入力をご利用ください。');
      return;
    }
    recognition = rec;
    rec.lang = 'ja-JP';
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    listening = true;
    setStopEnabled(true);
    setStatus('聞き取り中です…話してください（「停止」で終了）。');
    var gotResult = false;
    function finish(msg) {
      if (recogTimer) { clearTimeout(recogTimer); recogTimer = null; }
      listening = false;
      if (recognition === rec) recognition = null;
      setStopEnabled(false);
      if (msg) setStatus(msg);
    }
    // 無音・無反応のまま固まらないよう、一定時間で自動停止して案内する
    recogTimer = setTimeout(function () {
      try { rec.abort(); } catch (e) {}
      finish('音声が聞き取れませんでした。もう一度「話す」を押すか、テキスト入力をご利用ください。');
    }, 8000);
    rec.onresult = function (ev) {
      var interim = '', finalText = '';
      for (var i = ev.resultIndex; i < ev.results.length; i++) {
        if (ev.results[i].isFinal) finalText += ev.results[i][0].transcript;
        else interim += ev.results[i][0].transcript;
      }
      if (interim) {
        var now = Date.now();
        if (now - lastInterimAt > 300) { lastInterimAt = now; setStatus('聞き取り中：' + interim); }
      }
      if (finalText) {
        gotResult = true;
        field.value = (field.value + finalText).slice(0, 4000);
        field.dispatchEvent(new Event('input', { bubbles: true }));
        finish('回答欄に入力しました。内容を確認・修正してから次へ進んでください。');
        try { rec.stop(); } catch (e) {}
      }
    };
    rec.onerror = function (ev) {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        finish('マイクの許可が得られませんでした。ブラウザの設定でマイクを許可するか、テキスト入力をご利用ください。');
      } else if (ev.error === 'no-speech' || ev.error === 'audio-capture') {
        finish('音声が聞き取れませんでした。もう一度「話す」を押すか、テキスト入力をご利用ください。');
      } else if (ev.error === 'network') {
        finish('音声入力の通信でエラーが発生しました。テキスト入力をご利用ください。');
      } else if (ev.error !== 'aborted') {
        finish('音声入力でエラーが発生しました。テキスト入力をご利用ください。');
      } else {
        finish(gotResult ? null : '停止しました。');
      }
    };
    rec.onend = function () {
      if (listening) finish(gotResult ? null : '聞き取りを終了しました。もう一度「話す」を押すか、テキスト入力をご利用ください。');
    };
    try { rec.start(); } catch (e) {
      finish('音声入力を開始できませんでした。テキスト入力をご利用ください。');
    }
  }

  function applyMode() {
    var wrap = document.querySelector('.lesson-wrap');
    if (!wrap) return;
    wrap.classList.toggle('voice-on', mode === 'voice');
    wrap.querySelectorAll('[data-voice-mode]').forEach(function (b) {
      var on = b.dataset.voiceMode === mode;
      b.classList.toggle('selected', on);
      b.setAttribute('aria-pressed', String(on));
    });
    var panel = wrap.querySelector('.voice-panel');
    if (panel) panel.hidden = mode !== 'voice';
    if (mode === 'voice') {
      var msg = unsupportedMsg();
      if (msg) setStatus(msg);
      var listenBtn = wrap.querySelector('[data-voice="listen"]');
      var speakBtn = wrap.querySelector('[data-voice="speak"]');
      if (listenBtn) listenBtn.disabled = false;
      if (speakBtn) {
        speakBtn.disabled = !Recognition;
        speakBtn.hidden = !wrap.querySelector('textarea[data-field]');
      }
      wrap.querySelectorAll('[data-voice-speak]').forEach(function (b) { b.disabled = !Recognition; });
    } else {
      stopAll(true);
    }
  }

  function inject() {
    var wrap = document.querySelector('.lesson-wrap');
    if (!wrap) { stopAll(true); return; }
    if (wrap.querySelector('.voice-bar')) return;
    var bar = document.createElement('div');
    bar.className = 'voice-bar';
    bar.innerHTML =
      '<div class="voice-toggle" role="group" aria-label="学習モード">' +
      '<button type="button" data-voice-mode="text" aria-pressed="true">テキストで学ぶ</button>' +
      '<button type="button" data-voice-mode="voice" aria-pressed="false">音声で会話する</button></div>' +
      '<div class="voice-panel" hidden>' +
      '<p class="voice-guide">「聞く」で問いや解説を聞き、「話す」で答えましょう。認識結果は回答欄に入るので、確認・修正してから次へ進めます。音が出ない場合は、iPhoneのマナーモードを解除して音量を上げてください。</p>' +
      '<div class="voice-actions">' +
      '<button type="button" class="btn secondary sm voice-btn" data-voice="listen">🔊 聞く</button>' +
      '<button type="button" class="btn secondary sm voice-btn" data-voice="speak">🎤 話す</button>' +
      '<button type="button" class="btn secondary sm voice-btn" data-voice="stop" disabled>■ 停止</button></div>' +
      '<p class="voice-status" aria-live="polite"></p></div>';
    var stepBar = wrap.querySelector('.step-bar');
    if (stepBar) wrap.insertBefore(bar, stepBar); else wrap.insertBefore(bar, wrap.firstChild);
    wrap.querySelectorAll('textarea[data-field]').forEach(function (field) {
      var row = document.createElement('div');
      row.className = 'voice-field';
      row.innerHTML = '<button type="button" class="btn secondary sm voice-btn" data-voice-speak="' + field.id + '">🎤 この欄に話す</button>';
      var count = document.getElementById(field.id + '-count');
      var anchor = count || field;
      anchor.parentNode.insertBefore(row, anchor.nextSibling);
    });
    applyMode();
  }

  document.addEventListener('click', function (e) {
    var modeBtn = e.target.closest('[data-voice-mode]');
    if (modeBtn) {
      mode = modeBtn.dataset.voiceMode;
      try { localStorage.setItem('rapport-learn-mode', mode); } catch (err) {}
      if (mode === 'voice') primeSpeech();
      applyMode();
      return;
    }
    var fieldBtn = e.target.closest('[data-voice-speak]');
    if (fieldBtn && !fieldBtn.disabled) { speakInto(fieldBtn.dataset.voiceSpeak); return; }
    var btn = e.target.closest('[data-voice]');
    if (!btn || btn.disabled) return;
    if (btn.dataset.voice === 'listen') listen();
    else if (btn.dataset.voice === 'speak') speakInto(null);
    else if (btn.dataset.voice === 'stop') stopAll(false);
  });

  window.addEventListener('hashchange', function () { stopAll(true); });
  var app = document.getElementById('app');
  if (app) new MutationObserver(function () { inject(); }).observe(app, { childList: true, subtree: true });
  inject();
})();
