// ================================================================
// 島のサウンド一式（Web Audio APIで全てシンセ合成・音源ファイルなし）
// CSPが外部読み込みを禁止しているため、BGMも効果音もコードで鳴らす
// - BGM: マリンバ風の8小節ループ（C調・96bpm・ほのぼの）
// - 環境音: 波のノイズ＋ときどきカモメ
// - 効果音: 宝箱/ドア/ポップ/紙めくり/足音/接近チャイム
// 自動再生ポリシーのため、最初のユーザー操作(unlock)後に鳴り始める
// ================================================================

const STORE_KEY = "shokei-island-sound";

export class IslandAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = localStorage.getItem(STORE_KEY) !== "0";
    this.unlocked = false;
    this._schedTimer = null;
    this._gullTimer = null;
  }

  // 最初のユーザー操作で呼ぶ（ここでしかAudioContextを作らない）
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      this.enabled = false;
      return;
    }
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);

    this.bgmBus = this._gain(0.15, this.master);
    this.sfxBus = this._gain(0.5, this.master);
    this.ambBus = this._gain(0.09, this.master);

    this._startAmbience();
    this._startBgm();
    this._scheduleGull();

    if (!this.enabled) this.ctx.suspend();
    // 裏タブでは止める（enabled時のみ復帰）
    document.addEventListener("visibilitychange", () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend();
      else if (this.enabled) this.ctx.resume();
    });
  }

  toggle() {
    this.enabled = !this.enabled;
    localStorage.setItem(STORE_KEY, this.enabled ? "1" : "0");
    if (this.ctx) {
      if (this.enabled) this.ctx.resume();
      else this.ctx.suspend();
    }
    return this.enabled;
  }

  _gain(v, dest) {
    const g = this.ctx.createGain();
    g.gain.value = v;
    g.connect(dest);
    return g;
  }

  _midi(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  // マリンバ風の減衰音
  _pluck(midi, when, dur, gain, bus, type = "triangle") {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = this._midi(midi);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(gain, when + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(g);
    g.connect(bus);
    osc.start(when);
    osc.stop(when + dur + 0.05);
  }

  // 短いノイズ（足音・紙めくり用）
  _noise(when, dur, gain, filterFreq, bus, hipass = false) {
    const ctx = this.ctx;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = hipass ? "highpass" : "lowpass";
    f.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(f);
    f.connect(g);
    g.connect(bus);
    src.start(when);
  }

  // 周波数が滑る音（ポップ・カモメ用）
  _glide(f1, f2, when, dur, gain, bus, type = "sine") {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, when);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, f2), when + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(gain, when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(g);
    g.connect(bus);
    osc.start(when);
    osc.stop(when + dur + 0.05);
  }

  // ---------------- 効果音 ----------------
  sfx(name) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime + 0.01;
    const B = this.sfxBus;
    switch (name) {
      case "chest": {
        // タ・ラ・ラ・ラーン♪ ＋ キラキラ
        const seq = [72, 76, 79, 84];
        seq.forEach((m, i) => this._pluck(m, t + i * 0.075, 0.5, 0.22, B));
        [96, 100, 103].forEach((m, i) => this._pluck(m, t + 0.32 + i * 0.05, 0.35, 0.05, B, "sine"));
        break;
      }
      case "close":
        this._glide(392, 262, t, 0.13, 0.12, B);
        break;
      case "door":
        // コンコン ＋ ひらく
        this._noise(t, 0.06, 0.3, 500, B);
        this._noise(t + 0.11, 0.06, 0.25, 450, B);
        this._glide(220, 330, t + 0.24, 0.16, 0.08, B, "triangle");
        break;
      case "pop":
        this._glide(560, 920, t, 0.09, 0.14, B);
        break;
      case "paper":
        this._noise(t, 0.07, 0.16, 2400, B, true);
        break;
      case "step":
        this._noise(t, 0.045, 0.1, 320 + Math.random() * 120, B);
        break;
      case "ping":
        this._pluck(88, t, 0.25, 0.07, B, "sine");
        break;
    }
  }

  // ---------------- 波の環境音 ----------------
  _startAmbience() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      // ざらつきを抑えたブラウンノイズ
      last = (last + (Math.random() * 2 - 1) * 0.02) * 0.998;
      d[i] = last * 6;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 420;
    // 寄せては返すゆらぎ
    const swell = ctx.createGain();
    swell.gain.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.12;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.35;
    lfo.connect(lfoGain);
    lfoGain.connect(swell.gain);
    src.connect(lp);
    lp.connect(swell);
    swell.connect(this.ambBus);
    src.start();
    lfo.start();
  }

  _scheduleGull() {
    const next = 18000 + Math.random() * 17000;
    this._gullTimer = setTimeout(() => {
      if (this.ctx && this.enabled && !document.hidden) {
        const t = this.ctx.currentTime + 0.05;
        this._glide(1350, 880, t, 0.3, 0.035, this.ambBus);
        this._glide(1250, 820, t + 0.42, 0.34, 0.03, this.ambBus);
      }
      this._scheduleGull();
    }, next);
  }

  // ---------------- BGM（8小節ループ） ----------------
  _startBgm() {
    const BPM = 96;
    const beat = 60 / BPM;
    const loopBeats = 32;
    // コード進行: C / Am / F / G ×2（どうぶつの森風のほのぼの進行）
    const chords = [
      [48, 64, 67, 72], [45, 64, 69, 72], [41, 65, 69, 72], [43, 62, 67, 71],
      [48, 64, 67, 72], [45, 64, 69, 72], [41, 65, 69, 72], [43, 62, 67, 71],
    ];
    // メロディ: [拍, MIDIノート, 長さ(拍)]
    const mel = [
      [0, 72, 0.7], [1, 74, 0.45], [1.5, 76, 0.45], [2, 79, 1.6],
      [4, 76, 0.7], [5, 74, 0.45], [5.5, 72, 0.45], [6, 69, 1.6],
      [8, 72, 0.7], [9, 69, 0.45], [9.5, 67, 0.45], [10, 65, 0.9], [11, 69, 0.9],
      [12, 67, 0.7], [13, 69, 0.45], [13.5, 71, 0.45], [14, 74, 1.6],
      [16, 72, 0.7], [17, 74, 0.45], [17.5, 76, 0.45], [18, 79, 0.9], [19, 81, 0.9],
      [20, 79, 0.7], [21, 76, 0.45], [21.5, 74, 0.45], [22, 72, 1.6],
      [24, 69, 0.7], [25, 72, 0.45], [25.5, 74, 0.45], [26, 76, 0.9], [27, 74, 0.9],
      [28, 71, 0.45], [28.5, 74, 0.45], [29, 72, 2.6],
    ];

    // メロディと伴奏を独立したカーソルで少し先までスケジュールしていく
    const start = this.ctx.currentTime + 0.2;
    let melLoopStart = start;
    let melIdx = 0;
    let barTime = start;
    let bar = 0;

    const tick = () => {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const horizon = now + 0.45;
      // メロディ
      while (melLoopStart + mel[melIdx][0] * beat < horizon) {
        const [b, m, len] = mel[melIdx];
        const when = melLoopStart + b * beat;
        if (when >= now - 0.05) {
          this._pluck(m, when, len * beat * 0.95, 0.16, this.bgmBus);
          this._pluck(m + 12, when, len * beat * 0.6, 0.025, this.bgmBus, "sine");
        }
        melIdx++;
        if (melIdx >= mel.length) {
          melIdx = 0;
          melLoopStart += loopBeats * beat;
        }
      }
      // 伴奏（小節頭にポロンとつまびく＋ベース）
      while (barTime < horizon) {
        if (barTime >= now - 0.05) {
          const ch = chords[bar % chords.length];
          this._pluck(ch[0] - 12, barTime, beat * 1.6, 0.12, this.bgmBus, "sine"); // ベース
          this._pluck(ch[0] - 5, barTime + 2 * beat, beat * 1.2, 0.07, this.bgmBus, "sine");
          ch.slice(1).forEach((m, i) => this._pluck(m, barTime + 0.03 * i, beat * 1.4, 0.05, this.bgmBus));
        }
        bar++;
        barTime += 4 * beat;
      }
      this._schedTimer = setTimeout(tick, 100);
    };
    tick();
  }
}
