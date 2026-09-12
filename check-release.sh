#!/usr/bin/env bash
# 本番移行の状態チェック（staged-release スキルの雛形をこのサイト向けに調整）
#
#   bash check-release.sh gated   … Phase 2: 新版が本番に載り、かつ noindex で検索に出ない
#   bash check-release.sh public  … Phase 3: noindex が消え一般公開されている
#   bash check-release.sh <URL> gated|public  … 任意URLに対して実行
#
# 【このサイト固有の事情】
#   GitHub Pages は独自のHTTPヘッダを設定できない。したがって雛形の X-Robots-Tag ヘッダ
#   判定は使えず、noindex ゲートは HTML の <meta name="robots"> で行う。CSPも同様に
#   meta http-equiv で入っているため、セキュリティヘッダの検査も HTML 本文に対して行う。
set -uo pipefail

# ======================= 設定 =======================
CANONICAL_BASE="https://ohkubo3creator-max.github.io/portfolio"
# 新版にしか無いパス（3D版の依存。旧フラット版には存在しない）
NEW_MARKER_PATH="/vendor/three.module.min.js"
PAGES=( "/" "/works/abmcts-bracket.html" "/hp/" )
# noindex の検査対象。2026-08-16 にオーナー方針が「URLを知っている人だけが見られる」
# 状態へ変わったため、トップと作品詳細の両方を対象にする。片方だけ検索に残ると
# そこから全体へ辿れてしまい、方針が成立しないため。
NOINDEX_PAGES=( "/" "/works/abmcts-bracket.html" "/hp/" )
# 新版の本体アセット（欠けると島が起動しない）
ASSETS=( "/js/main.js" "/js/world.js" "/js/character.js" "/js/controls.js" "/js/ui.js" \
         "/js/data.js" "/js/audio.js" "/css/style.css" "/assets/bgm.m4a" \
         "/images/work-minutes.webp" "/images/thumbs/work-minutes.webp" "/images/ogp.png" \
         "/hp/hp.css" "/hp/img/pc-hero.webp" "/hp/img/sp-hero.webp" "/hp/img/sp-price.webp" \
         "/hp/img/pc-works.webp" "/hp/img/pc-voice.webp" "/hp/img/sp-contact.webp" "/hp/img/ogp.jpg" )
# 公開されてはいけない / もう存在してはいけないパス
LEAKS=( "/v2/" "/mock.html" "/GeminiAPI.png" "/SNSリサーチ.jpg" "/経費処理.png" \
        "/RELEASE.md" "/PORTFOLIO_BRIEF.md" "/README.md" "/check-release.sh" \
        "/hp/_src/data.json" "/hp/_src/template.html" "/hp/_src/build.py" )
# 到達導線（このサイトの「売上導線」に相当。消えると連絡・作品閲覧ができない）
LINKS=( "mailto:ohkubo3creator@gmail.com" "https://note.com/ai_lab_sho719" \
        "https://github.com/ohkubo3creator-max/portfolio" "/portfolio/works/abmcts-bracket.html" )
# トップHTMLに必ず含まれるべき文字列（CSP・静的フォールバック・3D起動点）
# 全ページ共通で必ず存在すべきもの（トップ専用の目印はここに入れない）
MUST_CONTAIN=( "Content-Security-Policy" "name=\"robots\"" )
# /hp/ 専用: 生成元から作られた印と、公開後の2節（欠けると build.py を通っていない版）
HP_MUST_CONTAIN=( "hp/_src/build.py" "id=\"after\"" "id=\"trying\"" "<time datetime=" )
# sitemap.xml はこのサイトには存在しない（旧版にも無かった）ため検査しない
CHECK_SITEMAP=0
# ====================================================

TARGET_BASE="$CANONICAL_BASE"
MODE="${1:-}"
if [[ "$MODE" == http* ]]; then TARGET_BASE="$1"; MODE="${2:-}"; fi
if [[ "$MODE" != "gated" && "$MODE" != "public" ]]; then
  echo "使い方: bash check-release.sh gated|public  [または <URL> gated|public]" >&2; exit 2
fi

if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then
  C_OK=$'\033[32m'; C_NG=$'\033[31m'; C_RS=$'\033[0m'
else C_OK=""; C_NG=""; C_RS=""; fi
ng=0
ok(){ printf "  %s✓%s %s\n" "$C_OK" "$C_RS" "$1"; }
bad(){ printf "  %s✗%s %s\n" "$C_NG" "$C_RS" "$1"; ng=$((ng+1)); }

CURL_OPTS=( -sS --connect-timeout 10 --max-time 40 )
# キャッシュ回避クエリを必ず付ける（デプロイ直後のエッジに旧応答が残るため）
cb(){ printf '%s%s?cb=%s' "$TARGET_BASE" "$1" "$RANDOM$RANDOM"; }
# curl は接続失敗時も %{http_code} に 000 を出力する。|| echo "000" を付けると
# "000000" になり「取得失敗（判定不能）」の分岐が永久に死ぬため、付けない。
http_code(){ curl "${CURL_OPTS[@]}" -o /dev/null -w '%{http_code}' "$(cb "$1")" 2>/dev/null; true; }
get_body(){ curl "${CURL_OPTS[@]}" "$(cb "$1")" 2>/dev/null; }

# <meta name="robots" content="..."> の content を小文字で返す（無ければ空）
meta_robots(){
  # tr '>' '>\n' は SET2 の余りが捨てられ恒等変換になり、改行が入らない（実測: 改行0個）。
  # そのため sed で実際に改行を入れ、content 値は非貪欲に取る（1行HTMLでも誤検出しない）。
  printf '%s' "$1" | tr -d '\r' | sed 's/>/>\n/g' \
    | grep -i '<meta[^>]*name=["'"'"']robots["'"'"']' | head -1 \
    | grep -o 'content=["'"'"'][^"'"'"']*' | head -1 \
    | sed -E 's/^content=.//' | tr 'A-Z' 'a-z'
}
# カンマ区切りトークンとして noindex/none を厳密判定
has_noindex_token(){
  local v="$1" t; [ -z "$v" ] && return 1
  IFS=',' read -ra _toks <<< "$v"
  for t in "${_toks[@]}"; do
    t="$(printf '%s' "$t" | tr -d ' ')"
    if [ "$t" = "noindex" ] || [ "$t" = "none" ]; then return 0; fi
  done
  return 1
}

echo "対象: $TARGET_BASE / モード: $MODE"

echo "── 1. 新版の配信"
c=$(http_code "$NEW_MARKER_PATH")
[ "$c" = "200" ] && ok "$NEW_MARKER_PATH → 200（3D版が載っている）" \
                 || bad "$NEW_MARKER_PATH → $c（旧版のままか取得失敗）"
top=$(get_body "/")
if [ -z "$top" ]; then
  bad "トップHTMLを取得できず（以降の本文判定は不能）"
else
  # 同じ理由（SIGPIPE + pipefail）でパイプを使わない
  if [[ "$top" == *"AI Development Island"* ]]; then
    ok "トップが新版のtitle"
  else
    bad "トップが旧版のまま（title不一致）"
  fi
fi

echo "── 2. 全ページの応答"
for p in "${PAGES[@]}"; do
  c=$(http_code "$p"); [ "$c" = "200" ] && ok "$p → 200" || bad "$p → $c"
done

echo "── 3. 本体アセット"
for p in "${ASSETS[@]}"; do
  c=$(http_code "$p"); [ "$c" = "200" ] && ok "$p → 200" || bad "$p → $c"
done

echo "── 4. 検索インデックスの可否（主眼）"
for p in "${NOINDEX_PAGES[@]}"; do
  body=$(get_body "$p")
  if [ -z "$body" ]; then
    bad "$p → 取得失敗（判定不能。合格にはしない）"
    continue
  fi
  v=$(meta_robots "$body")
  if has_noindex_token "$v"; then has=1; else has=0; fi
  if [ "$MODE" = "gated" ]; then
    [ "$has" = "1" ] && ok "$p → noindex 有効（値:'$v'）" \
                     || bad "$p → noindex が無い！検索に出る状態（値:'${v:-なし}'）"
  else
    [ "$has" = "0" ] && ok "$p → noindex なし（公開・値:'${v:-なし}'）" \
                     || bad "$p → '$v' が残存。ゲートの消し忘れ"
  fi
done

echo "── 5. 各ページに残っているべきもの"
# トップだけを見ると、作品詳細ページのCSP欠落のような事故を永久に検知できない
for p in "${PAGES[@]}"; do
  b=$(get_body "$p")
  if [ -z "$b" ]; then bad "$p → HTML未取得のため判定不能"; continue; fi
  for m in "${MUST_CONTAIN[@]}"; do
    # grep -q は一致した瞬間に終了するため、大きなHTMLを流すと printf が SIGPIPE で死に、
    # set -o pipefail の下ではパイプライン全体が失敗＝「無い」と誤判定される
    # （242KBのページで実際に踏んだ）。パイプを使わず bash の部分一致で判定する。
    if [[ "$b" == *"$m"* ]]; then ok "$p: $m"; else bad "$p: $m が無い"; fi
  done
done

echo "── 5b. /hp/ が生成元から作られているか"
hpb=$(get_body "/hp/")
if [ -z "$hpb" ]; then bad "/hp/ → HTML未取得のため判定不能"; else
  for m in "${HP_MUST_CONTAIN[@]}"; do
    if [[ "$hpb" == *"$m"* ]]; then ok "/hp/: $m"; else bad "/hp/: $m が無い"; fi
  done
fi

echo "── 6. 到達導線"
if [ -n "$top" ]; then
  for l in "${LINKS[@]}"; do
    n=$(printf '%s' "$top" | grep -Fo "$l" | wc -l | tr -d ' ')
    [ "$n" -ge 1 ] && ok "$l （${n}件）" || bad "$l が無い"
  done
else
  bad "トップHTML未取得のため導線を判定できず"
fi

echo "── 7. 内部ファイル・旧パスの漏れ"
for p in "${LEAKS[@]}"; do
  c=$(http_code "$p")
  if [ "$c" = "404" ]; then ok "$p → 404"
  elif [ "$c" = "000" ]; then bad "$p → 取得失敗（判定不能。合格にはしない）"
  else bad "$p → $c で見えている！"; fi
done

if [ "$CHECK_SITEMAP" = "1" ]; then
  echo "── 8. sitemap"
  sm=$(get_body "/sitemap.xml")
  n=$(printf '%s' "$sm" | grep -o '<loc>' | wc -l | tr -d ' ')
  [ "$n" -ge 1 ] && ok "sitemap ${n}件" || bad "sitemap を取得できず"
else
  echo "── 8. sitemap … このサイトには存在しないため検査しない（旧版にも無し）"
fi

echo "════════════════════════"
if [ "$ng" -eq 0 ]; then echo "結果: 合格"; exit 0
else echo "結果: 不合格（$ng 件）— ✗ を解消するまで次の段階へ進まない"; exit 1; fi
