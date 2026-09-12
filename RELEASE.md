# 本番移行手順書 — 3Dアイランド版への差し替え

対象: `https://ohkubo3creator-max.github.io/portfolio/`（GitHub Pages / `main` ブランチのルート配信）
方式: staged-release（Phase 1 準備 → Phase 2 本番に載せるが検索に出さない → Phase 3 公開）

## このサイト固有の事情

- **GitHub Pages は独自HTTPヘッダを設定できない。** `_headers` も `X-Robots-Tag` も効かない。
  そのため noindex ゲートは `index.html` の `<meta name="robots">` で行う。
  判定スクリプトもヘッダではなく HTML 本文を見る実装にしてある。
- **push = デプロイ。** `git push origin main` した瞬間に本番へ反映される。
  ローカルのコミットは本番に影響しない（＝Phase 1 の作業は安全）。
- CSP も `meta http-equiv` で入っているため、消えていないことを HTML 本文で検査する。

## ロールバック先（照合済み・2026-08-08）

| 項目 | 値 |
|---|---|
| 戻り先コミット | `66bfc1d` "BGMの音量をさらに上げる" |
| 内容 | 旧フラットデザイン版（生成りベース・カード11枚のグリッド） |
| 照合方法 | 本番配信中の `/` と `git show 66bfc1d:index.html` の md5 |
| 照合結果 | 両者とも `c7825a60480092e263fe6a303cbd370d` → **一致** |
| 旧版の目印 | HTMLに `AIで、動くしくみを。`（h1）と `css/style.css?v=20260627` |
| 新版の目印 | `/vendor/three.module.min.js` が 200、titleが `AI Development Island` |

**戻し方**（本番を旧版に戻す）:

```bash
git revert --no-edit <差し替えコミット>   # または git checkout 66bfc1d -- . して再コミット
git push origin main
# 伝播を待って確認:
curl -s "https://ohkubo3creator-max.github.io/portfolio/?cb=$RANDOM" | md5
#   → c7825a60480092e263fe6a303cbd370d なら復旧完了
```

## 判定スクリプト

`bash check-release.sh gated` / `bash check-release.sh public`

**逆向きテスト済み**（誤検出しない判定器であることを先に証明した）:

| テスト | 期待 | 結果 |
|---|---|---|
| 旧本番 × gated | 新版未配信を検出して不合格 | ✅ 不合格15件 / exit 1 |
| noindex中のv2 × gated | 検索判定が合格 | ✅ `noindex 有効` |
| 同じv2 × public | 消し忘れを検出 | ✅ `'noindex' が残存` |
| 到達不能URL × public | 合格に化けない | ✅ exit 1 |

### noindex ゲートの対象範囲について

ゲートを掛けるのは **トップ `/` のみ**。`works/abmcts-bracket.html` は 2026-06-27 から
公開・インデックス済みで、今回の移行で内容を一切変更しない。ここにゲートを掛けると
無関係なページを一時的に検索から落とす副作用しかないため、意図的に対象外とした。
（手抜きの「主要ページで足りる」ではなく、変更範囲に合わせた限定）

## Phase 1（完了・本番は無傷）

- [x] ロールバック先をハッシュ照合で確定
- [x] `v2/` の中身をリポジトリのルートへ昇格（`git mv` で履歴を維持）
  - `index.html` / `css/style.css` / `js/*.js`(7本) / `vendor/` / `assets/bgm.m4a`
  - `v2/images/` は root `images/` と全ファイル同一だったため破棄
  - 旧フラット版のHTML/CSS/JSは上書き（内容は git 履歴に残る）
- [x] 公開ゲート設置: `index.html` に `<meta name="robots" content="noindex, nofollow">`
      ＋ 解除手順をコメントで併記
- [x] `check-release.sh` 作成 ＋ 逆向きテストで健全性を証明
- [x] この手順書を作成

## Phase 2（本番へ載せる・検索には出さない）★オーナー指示待ち

```bash
git push origin main
# 伝播を待つ（GitHub Pagesのビルド完了まで30〜90秒）
bash check-release.sh gated      # 全項目 ✓ になるまで次へ進まない
```

確認すること:
- スクリプトが exit 0
- オーナーが本番URLで実機確認（音・操作感・スマホ）

## Phase 3（一般公開）★オーナー指示待ち

1. `index.html` の robots を戻す:
   `content="noindex, nofollow"` → `content="index, follow"`（ゲート用コメントも削除）
2. 消し忘れ検査:
   ```bash
   grep -c 'name="robots" content="noindex' index.html   # → 0 であること
   ```
3. `git push origin main` → 伝播を待つ → `bash check-release.sh public` で全項目 ✓
4. 公開後タスク（別スキル）:
   - Google Search Console でインデックス登録をリクエスト（`gsc-index-request`）
   - sitemap.xml は現状このサイトに無い。必要なら作成して送信（`gsc-sitemap-submit`）

## スクリプトで検証できない・オーナーに委ねる項目

| 項目 | 持ち主 | 状態 |
|---|---|---|
| **BGMの利用許諾**（`In a Sunny Day`。公開サイトでの配信可否） | オーナー | ✅ 2026-08-08 オーナーが「著作権等は問題ない」と確認済み |
| 実機（iPhone/Android）でのタッチ操作・音量 | オーナー | Phase 2 で確認 |
| BGM・効果音の音量バランスの最終判断 | オーナー | Phase 2 で確認 |
| 3D描画の重さ（低スペック端末での体感） | オーナー | Phase 2 で確認 |

## 記録

- **2026-08-08 Phase 1 完了。** 本番は旧版のまま無傷。ロールバック先 `66bfc1d` を md5 照合で確定。
  判定スクリプトを作成し、逆向きテスト4種で誤検出しないことを先に証明した。
- **2026-08-08 Phase 2 完了（`4a28997`）。** 本番へ3D版を配信、noindexゲート有効。
  `check-release.sh gated` 全項目 ✓ / exit 0。
  - 副産物: `/v2/` が 404 になり、同一内容が2箇所に存在する状態が解消された。
- **2026-08-08 Phase 3 完了（`421f872`）。一般公開。**
  robots を `index, follow` に戻し、push前に「noindexを含むrobotsメタ 0件」を機械検査。
  デプロイ後 `check-release.sh public` 全項目 ✓ / exit 0。

### 分かったこと・次に効く知見

- **GitHub Pages では雛形の `X-Robots-Tag` ヘッダ方式が使えない。** 独自ヘッダを設定する手段が
  無いため、noindex ゲートは HTML の `<meta name="robots">` で実装し、判定スクリプトも
  ヘッダではなく本文を見るよう作り替えた。次に GitHub Pages で移行する時も同じ判断でよい。
- **`works/abmcts-bracket.html` には robots メタが無い。** 既定でインデックス可。今回は
  内容を変更しないためゲート対象から意図的に外した（`NOINDEX_PAGES` に分離して明文化）。
  将来このページ自体を差し替える時は、ここにもゲートが要る。
- **push = 即デプロイ。** Phase の境界は「コミット」ではなく「push」で引く必要がある。
  ローカルコミットまでは何度でも安全にやり直せる。

## 未対応（必要になったら）

- `sitemap.xml` が存在しない（旧版から一貫して無い）。Search Console へ登録するなら作成する。
- 実機（iPhone/Android）での操作感・音量・3Dの重さは、オーナー確認に委ねている。

## 2026-08-16 「URLを知っている人だけが見られる」状態へ変更

オーナー方針の変更により、検索結果に出さない運用へ切り替えた（公開停止ではない。
URLを知っていれば誰でも従来どおり閲覧できる）。

- `index.html` と `works/abmcts-bracket.html` の robots を `noindex, nofollow` に
- **robots.txt での遮断はあえて行わない。** Disallow するとクローラが noindex を
  読めなくなり、被リンク経由でURLだけが検索結果に残る可能性がある。
  クロールは許可したまま noindex を返すのが正しい消し方
- `check-release.sh` の `NOINDEX_PAGES` に作品詳細ページを追加。以後この状態の
  検証は `bash check-release.sh gated` を使う（`public` は不合格になるのが正しい）

### 反映までの注意
既にインデックス済みのため、検索結果から消えるまでには次のクロールを待つ必要がある。
急ぐ場合は Google Search Console の「削除」→「一時的に削除」を併用する。

### この方針では防げないこと
- URLを知っている人・リンクを踏んだ人は閲覧できる（パスワード保護ではない）
- GitHubリポジトリが公開のため、リポジトリ経由でURLに到達しうる

## 2026-09-12 `/hp/` を追加（Facebookページから案内する、HP制作の実例ページ）

- 目的: Facebookページ「ホームページ制作サポート 大久保」のウェブサイト欄から、
  「AIで作ったホームページの実物」を1クリックで見せる。3Dの島を歩かずに済む、プレーンな1ページ。
- 内容: 実際に納品した千葉県の清掃事業者様のサイトのスクリーンショット（PC／スマホ）、工夫した点、AIと人の分担、
  実サイトへのリンク。**文章と画像では屋号・代表名・電話・所在地を出さない**（画像は撮影時にロゴをぼかし、
  社名・電話・市名・登録番号・評価サイト名を記号に置換）。リンク先で分かることは差し支えない（オーナー判断 2026-09-12。
  掲載は口頭の同意にもとづく。業種・地域は出してよい）。撮影スクリプトはリポジトリ外。
- 方針の継承: サイト全体の「URLを知っている人だけが見られる」に合わせ `noindex, nofollow`。CSP あり・JS なし。
- 検査: `check-release.sh` の `PAGES` / `NOINDEX_PAGES` / `ASSETS` に `/hp/` と画像を追加。
  以後 `bash check-release.sh gated` で `/hp/` も判定される。
- 併せて `js/data.js` の同案件（`work-client-fullstack`）の説明を「千葉県の清掃事業者様」と業種が分かる形にし、
  陳腐化していたページ数（11→22）を実測値に直した。直リンクは従来どおり。

## 2026-09-12 `/hp/` を生成式にし、公開後の成果・変更・試行中の3節を追加

- 目的: ページの事実（ページ数・確認日）が手書きのまま古くなるのを止める。あわせて
  「公開してから起きたこと」「公開後に変えたこと」「いま試していること」を載せ、
  公開して終わりでないことを実物で示す（オーナー指示 2026-09-12）。
- 構成: `hp/_src/data.json`（文章と実測値）＋ `hp/_src/template.html` → `hp/_src/build.py` → `hp/index.html`。
  **`hp/index.html` は生成物。直接編集しない。** `_src/` は Jekyll の `_` 規則と `_config.yml` の
  exclude で配信から外し、`check-release.sh` の LEAKS で 404 を機械判定する。
- 自動で変わるのは `measured`（ページ数・確認日。実サイトの sitemap.xml を数える）だけ。
  文章は人が data.json に書く。固有名詞（屋号・代表名・局名・町名・電話）は `build.py` の
  FORBIDDEN で生成が止まる。`<img>` の width/height/alt 欠落、noindex・CSPの欠落、`<script>` の混入も止める。
- 事実の根拠: 「テレビ局から電話で連絡」は 2026-08-30 の電話記録（局名・用件は出さない。
  取材・放送とは書かない）。「4ページ→22ページ・記事14本」は成果報告書 2026-08-31 と本番 sitemap の実測。
  「いま試していること」5件は本番未反映（/media が 404、記事見出しが旧のまま）を実測して分けた。
- 技術面: skip link・`<dl>`・`<time>`・`decoding="async"`・先頭画像に `fetchpriority="high"`・
  `object-src 'none'`・`prefers-reduced-motion`・`:focus-visible`・印刷CSS・ヘッダーの相談リンクを
  44px 以上に（実測 32px だった）。Playwright で 375/320/1280 の横はみ出し 0・最小文字 18px を確認。
- 監査: ペル・りつ（`ai-donyu_Cloud/analytics/reports/2026-09-12_*_ポートフォリオHP実例ページ_v2.md`）。
- 月次の自動確認: スケジュールタスク `portfolio-hp-monthly`（毎月1日 9:00）が
  `build.py --refresh` → commit → push → `check-release.sh gated` → 結果と「文章の更新候補」をメール。
  文章は自動では書き換えない（候補をメールで出し、人が data.json を直す）。
  不合格なら `git revert` して push し、メールで知らせる。
