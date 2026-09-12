#!/usr/bin/env python3
"""hp/index.html を生成する。

  python3 hp/_src/build.py            … data.json + template.html → hp/index.html
  python3 hp/_src/build.py --refresh  … 実サイトの sitemap.xml からページ数を数え直してから生成
  python3 hp/_src/build.py --check    … 生成結果が今の index.html と一致するか（書き込まない・不一致なら exit 1）

方針:
  - 文章は人が data.json に書く。自動で変わるのは measured（ページ数・確認日）だけ
  - 固有名詞（屋号・代表名・局名・町名・電話）が混ざったら生成を止める（FORBIDDEN）
  - 画像は width/height/alt が揃っていないと止める
標準ライブラリだけで動く（依存なし）。
"""
from __future__ import annotations

import datetime as dt
import html
import json
import re
import sys
import urllib.request
from pathlib import Path

SRC = Path(__file__).resolve().parent
HP = SRC.parent
DATA = SRC / "data.json"
TEMPLATE = SRC / "template.html"
OUT = HP / "index.html"

# 公開ページに出してはいけない語（2026-09-12 掲載方針: 業種・地域は出す／個人名・固有名詞は出さない）
FORBIDDEN = [
    "江口", "Y&A", "Y＆A", "YA House", "ワイエー", "浜野",
    "080-", "090-", "070-",
    "フジテレビ", "日本テレビ", "日テレ", "NHK", "読売テレビ", "チバテレ", "千葉テレビ", "Yahoo",
    "ミヤネ屋", "ZIP", "news zero", "news every",
    "山本", "mine-wine", "Mine",
    # 顧客サイト側で非公開扱いの局名・番組名と、地域の市名（2026-09-12 りつ指摘）
    "テレビ朝日", "モーニングショー", "羽鳥", "印西",
    "Y&amp;A",
]


def load() -> dict:
    return json.loads(DATA.read_text(encoding="utf-8"))


def save(data: dict) -> None:
    DATA.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def refresh(data: dict) -> dict:
    """実サイトの sitemap.xml を読み、measured を実測値で置き換える。"""
    base = data["site"]["url"].rstrip("/")
    url = base + "/sitemap.xml"
    req = urllib.request.Request(url, headers={"User-Agent": "portfolio-hp-build/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        xml = r.read().decode("utf-8", "replace")
    locs = re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", xml)
    if not locs:
        raise SystemExit(f"sitemap に <loc> が無い: {url}")
    paths = [re.sub(r"^https?://[^/]+", "", u) for u in locs]
    en = [p for p in paths if p.startswith("/en/")]
    cols = [p for p in paths if "/column/" in p]
    m = data["measured"]
    before = dict(m)
    m.update({
        "checked_at": dt.date.today().isoformat(),
        "source": "sitemap.xml",
        "pages_total": len(paths),
        "pages_ja": len(paths) - len(en),
        "pages_en": len(en),
        "columns": len(cols),
    })
    changed = {k: (before.get(k), m[k]) for k in m if before.get(k) != m[k] and k != "checked_at"}
    print(f"refresh: {url} → 全{m['pages_total']}（日本語{m['pages_ja']}／英語{m['pages_en']}／記事{m['columns']}）")
    if changed:
        print("  変化: " + ", ".join(f"{k} {a}→{b}" for k, (a, b) in changed.items()))
    else:
        print("  変化なし（確認日だけ更新）")
    return data


def jp_date(iso: str) -> str:
    y, mo, d = iso.split("-")
    return f"{int(y)}年{int(mo)}月{int(d)}日"


def esc(s: str) -> str:
    return html.escape(s, quote=True)


def render(data: dict) -> str:
    t = TEMPLATE.read_text(encoding="utf-8")
    m = dict(data["measured"])
    m["checked_at_label"] = jp_date(m["checked_at"])
    ctx = {"page": data["page"], "site": data["site"], "measured": m}

    # 文章の中の {pages_total} などは measured / site の値で埋める
    fmt = {**data["site"], **m}

    def outcomes() -> str:
        rows = []
        for o in data["outcomes"]:
            body = o["body"].format(**fmt)
            rows.append(
                f'          <div class="outcome">\n'
                f'            <h4>{esc(o["title"])}</h4>\n'
                f'            <p>{esc(body)}</p>\n'
                f'          </div>'
            )
        return "\n".join(rows)

    def timeline(items: list[dict]) -> str:
        rows = []
        for it in items:
            when = it.get("when")
            label = esc(it["when_label"])
            time_tag = f'<time datetime="{esc(when)}">{label}</time>' if when else label
            rows.append(
                f'          <li><span class="when">{time_tag}</span>'
                f'<span class="what">{esc(it["what"])}</span></li>'
            )
        return "\n".join(rows)

    t = t.replace("{{outcomes}}", outcomes())
    t = t.replace("{{changelog_live}}", timeline(data["changelog_live"]))
    t = t.replace("{{trying_now}}", timeline(data["trying_now"]))
    t = t.replace("{{trying_now_note}}", esc(data["trying_now_note"]))

    def sub(mo: re.Match) -> str:
        a, b = mo.group(1), mo.group(2)
        v = ctx[a][b]
        return esc(str(v))

    t = re.sub(r"\{\{(page|site|measured)\.([a-z_]+)\}\}", sub, t)
    return t


def _walk_strings(v):
    if isinstance(v, str):
        yield v
    elif isinstance(v, dict):
        for x in v.values():
            yield from _walk_strings(x)
    elif isinstance(v, list):
        for x in v:
            yield from _walk_strings(x)


def guard(out: str, data: dict | None = None) -> list[str]:
    errs: list[str] = []
    # html.escape 後だけを見ると "Y&A" が "Y&amp;A" になって素通りする。元データも検査する
    if data is not None:
        raw = "\n".join(s for k, v in data.items() if k != "_comment" for s in _walk_strings(v))
        for w in FORBIDDEN:
            if w in raw:
                errs.append(f"禁止語が data.json にある: {w!r}")
    left = re.findall(r"\{\{[^}]*\}\}", out)
    if left:
        errs.append(f"未置換のプレースホルダ: {left[:5]}")
    for w in FORBIDDEN:
        if w in out:
            errs.append(f"禁止語が本文にある: {w!r}")
    for img in re.findall(r"<img\b[^>]*>", out):
        for attr in ("width", "height", "alt", "src"):
            if not re.search(rf'\b{attr}="[^"]+"', img):
                errs.append(f"img に {attr} が無い: {img[:80]}")
    if 'name="robots" content="noindex' not in out:
        errs.append("noindex が無い")
    if "Content-Security-Policy" not in out:
        errs.append("CSP が無い")
    if "<script" in out:
        errs.append("JS を使わない方針なのに <script> がある")
    return errs


def main(argv: list[str]) -> int:
    data = load()
    if "--refresh" in argv:
        data = refresh(data)
        save(data)
    out = render(data)
    errs = guard(out, data)
    if errs:
        print("生成を止めました:", file=sys.stderr)
        for e in errs:
            print("  ✗ " + e, file=sys.stderr)
        return 1
    if "--check" in argv:
        cur = OUT.read_text(encoding="utf-8") if OUT.exists() else ""
        if cur == out:
            print("check: index.html は最新")
            return 0
        print("check: index.html が data/template と食い違っている（build.py を実行して更新する）", file=sys.stderr)
        return 1
    prev = OUT.read_text(encoding="utf-8") if OUT.exists() else ""
    OUT.write_text(out, encoding="utf-8")
    print(f"wrote {OUT.relative_to(HP.parent)} ({len(out.encode('utf-8'))} bytes)"
          + ("" if prev != out else "  変更なし"))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
