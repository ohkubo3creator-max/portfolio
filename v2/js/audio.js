// ================================================================
// 島のサウンド一式
// - BGM: assets/bgm.m4a（1ループ202.72秒に切り出し済み）を<audio loop>で
//   ストリーミング再生し、WebAudioのバスへ接続（音量・ミュート統合）。
//   読み込みに失敗したときだけシンセBGMにフォールバックする
// - 環境音: 波のノイズ＋ときどきカモメ（シンセ合成）
// - 効果音: 宝箱/ドア/ポップ/紙めくり/足音/接近チャイム（シンセ合成）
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

    this.bgmBus = this._gain(0.4, this.master);
    this.sfxBus = this._gain(0.85, this.master);
    this.ambBus = this._gain(0.06, this.master);

    this._startAmbience();
    this._startBgm();
    this._scheduleGull();

    if (!this.enabled) this.ctx.suspend();
    // 裏タブでは止める（enabled時のみ復帰）
    document.addEventListener("visibilitychange", () => {
      if (!this.ctx) return;
      if (document.hidden) {
        this.ctx.suspend();
        this._bgmEl?.pause();
      } else if (this.enabled) {
        this.ctx.resume();
        this._bgmEl?.play().catch(() => {});
      }
    });
  }

  toggle() {
    this.enabled = !this.enabled;
    localStorage.setItem(STORE_KEY, this.enabled ? "1" : "0");
    if (this.ctx) {
      if (this.enabled) {
        this.ctx.resume();
        this._bgmEl?.play().catch(() => {});
      } else {
        this.ctx.suspend();
        this._bgmEl?.pause();
      }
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
        // ドン！→タ・ラ・ラ・ラーン♪→ジャン！＋キラキラの豪華ファンファーレ
        this._noise(t, 0.09, 0.5, 260, B); // フタが開くドン
        const seq = [72, 76, 79, 84];
        seq.forEach((m, i) => this._pluck(m, t + 0.06 + i * 0.09, 0.55, 0.4, B));
        [72, 76, 79, 84].forEach((m) => this._pluck(m, t + 0.48, 0.9, 0.22, B)); // 和音ジャン！
        [96, 100, 103, 108].forEach((m, i) => this._pluck(m, t + 0.5 + i * 0.06, 0.4, 0.12, B, "sine"));
        break;
      }
      case "close":
        this._glide(392, 262, t, 0.13, 0.2, B);
        break;
      case "door":
        // コンコン！ ＋ ようこそのタ・ダーン
        this._noise(t, 0.07, 0.55, 520, B);
        this._noise(t + 0.12, 0.07, 0.5, 470, B);
        this._pluck(67, t + 0.28, 0.3, 0.3, B);
        this._pluck(72, t + 0.4, 0.6, 0.35, B);
        this._pluck(76, t + 0.4, 0.6, 0.2, B);
        break;
      case "pop":
        this._noise(t, 0.03, 0.25, 3000, B, true); // プチッ
        this._glide(560, 1050, t, 0.1, 0.3, B);
        break;
      case "paper":
        this._noise(t, 0.06, 0.32, 2400, B, true);
        this._noise(t + 0.07, 0.05, 0.22, 3200, B, true);
        break;
      case "step":
        this._noise(t, 0.045, 0.13, 320 + Math.random() * 120, B);
        break;
      case "ping":
        // ピン・ポン↑（気づきやすい2音チャイム）
        this._pluck(88, t, 0.18, 0.16, B, "sine");
        this._pluck(93, t + 0.12, 0.3, 0.18, B, "sine");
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

  // ---------------- BGM ----------------
  // 本命: assets/bgm.m4a をループ再生（1ループぶんに切り出し済みなので
  // <audio loop> でも継ぎ目は内容が連続する）。失敗したらシンセにフォールバック
  _startBgm() {
    const el = new Audio("assets/bgm.m4a");
    el.loop = true;
    el.preload = "auto";
    this._bgmEl = el;
    let fellBack = false;
    el.addEventListener("error", () => {
      if (fellBack) return;
      fellBack = true;
      this._bgmEl = null;
      this._startSynthBgm();
    });
    const src = this.ctx.createMediaElementSource(el);
    src.connect(this.bgmBus);
    el.play().catch(() => {
      /* 再生開始はunlock直後のジェスチャ内なので通常成功する */
    });
  }

  // ---------------- フォールバックBGM（シンセの8小節ループ） ----------------
  _startSynthBgm() {
    const bus = this._gain(0.38, this.bgmBus); // ファイルBGM基準のバス音量に合わせて下げる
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
          this._pluck(m, when, len * beat * 0.95, 0.16, bus);
          this._pluck(m + 12, when, len * beat * 0.6, 0.025, bus, "sine");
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
          this._pluck(ch[0] - 12, barTime, beat * 1.6, 0.12, bus, "sine"); // ベース
          this._pluck(ch[0] - 5, barTime + 2 * beat, beat * 1.2, 0.07, bus, "sine");
          ch.slice(1).forEach((m, i) => this._pluck(m, barTime + 0.03 * i, beat * 1.4, 0.05, bus));
        }
        bar++;
        barTime += 4 * beat;
      }
      this._schedTimer = setTimeout(tick, 100);
    };
    tick();
  }
}
