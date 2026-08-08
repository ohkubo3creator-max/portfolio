// ================================================================
// サイトの全コンテンツ（旧ポートフォリオから移植。文言は変えない）
// 3Dワールド側はこのデータを参照するだけにして、内容と見た目を分離する
// ================================================================

// 作品（宝箱の中身）。順番は「つぎの宝箱へ」ナビの順でもある
export const WORKS = [
  {
    id: "work-minutes",
    title: "録音を議事録まで全部自動で",
    img: "images/work-minutes.png",
    alt: "録音から議事録までを自動化するパイプライン。6時間37分の録音を処理し幻覚候補75件を自動除外",
    lines: ["6時間37分の録音を実処理", "長尺の暴走を分割で構造的に予防", "ローカル完結・外部に送らない"],
  },
  {
    id: "work-kaggle",
    title: "精度が落ちた原因を突き止める",
    img: "images/work-kaggle-s6e7.png",
    alt: "Kaggle Playground S6E7で7版を反復し、交差検証macro-F1を0.9111から0.9125へ改善した記録",
    lines: ["Kaggle S6E7 / LightGBM", "交差検証 macro-F1 0.9111→0.9125", "退行をアブレーションで特定"],
  },
  {
    id: "work-oss",
    title: "202件を調べて空白地帯を見つける",
    img: "images/work-oss-survey.png",
    alt: "OSS202件を調査し、日本語の文節整形を解決済みのツールが0件だと特定した技術選定",
    lines: ["Premiere UXPプラグインの技術選定", "202件を棚卸し→24件を精読", "自作すべき領域を特定"],
  },
  {
    id: "work-excel",
    title: "212シートの発行システムを移植",
    img: "images/work-excel-gas.png",
    alt: "212シート・VBAマクロ15本のExcel発行システムをGoogleスプレッドシートとGASへ移植",
    lines: ["Excel VBA → スプレッドシート+GAS", "マクロ15本を5メニューに集約", "移植コストを最小化して1日で完了"],
  },
  {
    id: "work-bracket",
    title: "AI探索で機械部品を軽量化",
    img: "images/work-bracket.png",
    alt: "AB-MCTS×Fuguで機械部品を軽量化した技術検証のまとめ",
    lines: ["Sakana AB-MCTS × Fugu", "制約内で約85%軽量化"],
    link: "/portfolio/works/abmcts-bracket.html",
    linkLabel: "詳細ページを見る（インタラクティブ）",
  },
  {
    id: "work-insta",
    title: "Instagramのライバル調べを自動化",
    img: "images/work-sns-sheet-real.png",
    alt: "Instagram競合リサーチ自動化",
    lines: ["毎朝10アカウントを自動収集・スコア化", "→ スプレッドシートへ自動転記"],
    bodyTitle: "毎朝、競合リサーチを自動で",
    body: [
      "ライバルのアカウント情報を毎朝自動で集めて、人気の度合いを点数にし、表（スプレッドシート）に書き込むところまで全部自動。急に伸びたアカウントを見つけ出すのも自動です。アカウント名は黒塗りで非公開にしています。",
    ],
  },
  {
    id: "work-shap",
    title: "「伸びる動画」を機械学習で分析",
    img: "images/work-shap.png",
    alt: "動画の伸びを予測するAIのSHAP分析グラフ",
    lines: ["機械学習・SHAP / 動画編集の特徴量", "テンポ・字幕・つかみ・明るさが効く"],
    bodyTitle: "「伸びる動画」の条件を機械学習で分析",
    body: [
      "どんな編集の動画が伸びるかを機械学習（AI）で予測し、SHAP（予測の理由の見える化）で効いている要素を分析。カットの速さ・大きな字幕・つかみの長さ・明るさが効果的だと分かりました。感覚ではなくデータで語れます。",
    ],
  },
  {
    id: "work-titanic-viz",
    title: "タイタニック:生存率の可視化",
    img: "images/work-titanic-features.png",
    alt: "タイタニックの特徴量重要度と性別・客室クラス別の生存率",
    lines: ["特徴量の重要度・EDA", "性別・客室クラス別の生存率"],
  },
  {
    id: "work-titanic-score",
    title: "AIで生き残りを予測",
    img: "images/work-titanic-score.png",
    alt: "AIで生き残りを予測（交差検証0.8485・本番LB0.79665へ改善）",
    lines: ["CatBoost / 27特徴量・5分割検証", "交差検証0.8485・本番LB0.79665"],
    bodyTitle: "機械学習の基礎を、手を動かして",
    body: [
      "タイタニックの乗客データで「生き残るか」を予測。前処理から予測・答え合わせまで実装し、5分割の交差検証で平均0.8485、本番（Kaggle）スコア0.79665まで改善しました。FareやAge、性別・客室クラスなど「どの情報が効いたか」まで可視化しています。流行りものだけでなく、基礎を自分の手で固めています。",
    ],
  },
  {
    id: "work-puzzle",
    title: "ぷよぷよ風パズルゲーム",
    img: "images/work-puzzle.png",
    alt: "自作のぷよぷよ風パズルゲーム",
    lines: ["ブラウザで動くゲームを自作", "連鎖・スコア・レベル・NEXT実装"],
  },
  {
    id: "work-freee",
    title: "会計freee連携・AI仕訳自動化",
    img: "images/work-freee-sq.png",
    alt: "freeeと連携したAI仕訳自動化システム",
    lines: ["Claude APIで勘定科目を判定", "個人情報を送らない安全設計"],
    bodyTitle: "会計freeeと連携、AIで仕訳を自動化",
    body: [
      "freee / マネーフォワード会計の明細を読み込み、1件ずつAIで勘定科目を判定 → 仕訳データを自動生成して登録まで。マイナンバー・口座番号・パスワードはAIに送らない「データフロー設計」で、機密情報を物理的にブロックしています。",
      "その後さらに作り込み、レシートを指定フォルダに置くだけで自動記帳されるところまで到達。読み取りAIは「サブスクのClaude → 手元で動くAI → 従量課金API」の順に切り替える三段構えにして、毎月の追加費用がかからない設計にしました。精度が読みきれない手元AIの結果は自動登録せず必ず下書き止まりにするなど、AIの信頼度に応じて自動化の深さを変えています。セットアップ手順書つきの配布キットまで用意し、他の人がそのまま使える形にしました。",
    ],
  },
];

// わたしのこと（家に入ると見られる）
export const ABOUT = {
  title: "わたしのこと",
  lead: [
    "はじめまして、大久保翔啓です。AIといっしょに、めんどうな作業を「自動で動くしくみ」に変えるのが好きです。",
    "とくに得意なのは、データを深く読み解く分析——「なぜ伸びるのか」「何が効いているのか」まで、数字で根拠を示します。",
    "わかったことは気軽に共有していきたいので、気になることがあれば、いつでも声をかけてください。",
  ],
  profiles: [
    {
      icon: "📊",
      en: "DATA",
      role: "数字とグラフで示す",
      text: "「なぜ伸びるのか」「何が効いているのか」まで、データを深く掘り下げて分析します。見ただけで伝わる数字とグラフにして、根拠をはっきり示すのが得意です。",
    },
    {
      icon: "🔄",
      en: "AUTOMATION",
      role: "自動で回るようにする",
      text: "一回きりの作業で終わらせず、毎日ひとりでに動くしくみにします。手を止めても回り続ける仕組みづくりが得意です。",
    },
    {
      icon: "🤝",
      en: "WITH AI",
      role: "AIと一緒につくる",
      text: "AIを相棒にして、考えるところから作り上げるところまで一緒に進めます。アイデアを「実際に動くもの」にします。",
    },
  ],
};

// お知らせ（掲示板）
export const NEWS = [
  { date: "2026.07.22", text: "録音から議事録までを自動化するパイプラインを作品に追加しました" },
  { date: "2026.07.18", text: "AI仕訳の自動化を作り込み、フォルダに置くだけで記帳される配布キットまで用意しました" },
  { date: "2026.07.12", text: "Excel 212シートの発行システムをスプレッドシート＋GASへ移植した事例を追加しました" },
  { date: "2026.07.11", text: "Kaggle Playground S6E7で7版を反復し、精度が落ちた原因の特定過程を作品に追加しました" },
  { date: "2026.07.07", text: "OSS 202件の調査にもとづく技術選定を作品に追加しました" },
  { date: "2026.06.27", text: "Sakana AIのAB-MCTS×Fuguで機械部品を軽量化する技術検証を作品に追加しました" },
  { date: "2026.06.14", text: "freee / MF会計と連携したAI仕訳自動化システムを作品に追加しました" },
  { date: "2026.06.14", text: "ポートフォリオサイトのデザインをリニューアルしました" },
  { date: "2026.06.12", text: "タイタニックの分析（可視化・AI予測）を作品に追加しました" },
  { date: "2026.06.09", text: "「伸びる動画」のAI分析（SHAP）を作品に追加しました" },
  { date: "2026.06.09", text: "Instagram競合リサーチの自動化を公開しました" },
];

// 概要・れんらく（ポスト）
export const INFO = {
  rows: [
    { th: "NAME", td: "大久保　翔啓 / Shokei Ohkubo — AI Development Portfolio" },
    { th: "FOCUS", td: "AIを使った自動化と、データ分析・機械学習" },
    {
      th: "STACK",
      td: "Claude Code / Python / pandas・scikit-learn・LightGBM・CatBoost / Whisper（音声認識） / Next.js・TypeScript / Google Apps Script / Three.js / HTML・CSS・JavaScript",
    },
    { th: "DOING", td: "AI開発を学びながら、実際に動くものを制作中" },
    {
      th: "NOTE",
      td: "note.com/ai_lab_sho719 — 非エンジニアが悩んだこと・うまくいったこと・失敗したことを、包み隠さず書いています",
    },
  ],
  links: [
    { label: "✉️ メールを送る", href: "mailto:ohkubo3creator@gmail.com" },
    { label: "📝 note を読む", href: "https://note.com/ai_lab_sho719", external: true },
    { label: "🐙 GitHub", href: "https://github.com/ohkubo3creator-max/portfolio", external: true },
  ],
};

// ボトルメール（note）
export const NOTE = {
  title: "ボトルメール",
  text: [
    "浜辺に流れついたボトルには、noteへの招待状が入っていました。",
    "非エンジニアが悩んだこと・うまくいったこと・失敗したことを、包み隠さず書いています。",
  ],
  href: "https://note.com/ai_lab_sho719",
  linkLabel: "note を読みにいく",
};

// あそびかた（看板）
export const PLAY = {
  title: "この島のあそびかた",
  sections: [
    {
      h: "🖥 パソコンの場合",
      items: ["WASD / 矢印キー … あるく", "スペース / クリック … しらべる・ひらく", "ESC … とじる"],
    },
    {
      h: "📱 スマホの場合",
      items: ["画面をドラッグ … ジョイスティックであるく", "タップ … その場所へいどう / しらべる"],
    },
    {
      h: "🏝 island のあんない",
      items: [
        "宝箱 … 作品がはいっています（全11個）",
        "いえ … わたしのことが分かります",
        "けいじばん … お知らせ",
        "ポスト … プロフィール・れんらく先",
        "ボトルメール … note への招待状",
        "右上の🔊 … BGM・効果音のオン/オフ",
      ],
    },
  ],
  footer: "あるくのが面倒なときは、右上の「もくじ」からぜんぶ直接ひらけます。",
};

// メニュー（もくじ）の構成
export const MENU_SECTIONS = [
  {
    h: "たからばこ（作品）",
    items: WORKS.map((w) => ({ id: w.id, label: w.title, img: w.img })),
  },
  {
    h: "しまの施設",
    items: [
      { id: "about", label: "🏠 いえ — わたしのこと" },
      { id: "news", label: "📌 けいじばん — お知らせ" },
      { id: "info", label: "📮 ポスト — プロフィール・れんらく" },
      { id: "note", label: "🍾 ボトルメール — note" },
      { id: "play", label: "🪧 かんばん — あそびかた" },
    ],
  },
];
