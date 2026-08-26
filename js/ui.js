// ================================================================
// 2D UI: 一覧メニュー / モーダル / イントロ / しらべるプロンプト
// 3Dを歩かなくても、ここから全コンテンツへ直接たどり着ける
// ================================================================
import { WORKS, ABOUT, NEWS, INFO, NOTE, PLAY, HIRE, TRUST, MENU_SECTIONS } from "./data.js";

export function initUI({ onActivate, onModalClosed, onUi }) {
  const menuBtn = document.getElementById("menu-btn");
  const brandBtn = document.getElementById("brand");
  const menu = document.getElementById("menu");
  const modalRoot = document.getElementById("modal-root");
  const promptEl = document.getElementById("prompt");
  const promptLabel = document.getElementById("prompt-label");
  const intro = document.getElementById("intro");

  let modalOpenId = null;
  let lastFocused = null; // モーダルを開く直前にフォーカスしていた要素

  // ---------- 一覧メニュー ----------
  for (const section of MENU_SECTIONS) {
    const h = document.createElement("h3");
    h.textContent = section.h;
    menu.appendChild(h);
    const ul = document.createElement("ul");
    for (const item of section.items) {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      if (item.img) {
        const img = document.createElement("img");
        // 40px表示に原寸を落とすと一覧を開くだけで1.5MB取得していたため、
        // 80pxのサムネを使う（thumb が無い項目は従来どおり本体にフォールバック）
        img.src = item.thumb || item.img;
        img.alt = "";
        img.loading = "lazy";
        img.width = 40;
        img.height = 40;
        btn.appendChild(img);
      }
      btn.appendChild(document.createTextNode(item.label));
      btn.addEventListener("click", () => {
        closeMenu();
        onActivate(item.id, { via: "menu" });
      });
      li.appendChild(btn);
      ul.appendChild(li);
    }
    menu.appendChild(ul);
  }
  {
    const foot = document.createElement("p");
    foot.className = "menu-foot";
    foot.textContent = `© ${new Date().getFullYear()} 大久保 翔啓 — AI Development Portfolio`;
    menu.appendChild(foot);
  }

  // 左上の名前と「☰ 一覧」は同じ操作。名前を押しても反応が返るようにしている
  function setExpanded(v) {
    for (const b of [menuBtn, brandBtn]) b.setAttribute("aria-expanded", String(v));
  }
  function openMenu() {
    menu.hidden = false;
    setExpanded(true);
    onUi?.("menu");
  }
  function closeMenu() {
    if (menu.hidden) return;
    menu.hidden = true;
    setExpanded(false);
    onUi?.("menu");
  }
  const toggleMenu = () => (menu.hidden ? openMenu() : closeMenu());
  menuBtn.addEventListener("click", toggleMenu);
  brandBtn.addEventListener("click", toggleMenu);

  // ---------- イントロ ----------
  document.getElementById("intro-walk").addEventListener("click", () => {
    intro.hidden = true;
  });
  document.getElementById("intro-list").addEventListener("click", () => {
    intro.hidden = true;
    openMenu();
  });
  // 発注者はここから入る。島を歩かずに要件と実績と連絡先へ到達できる
  document.getElementById("intro-hire").addEventListener("click", () => {
    intro.hidden = true;
    onActivate("hire", { via: "menu" });
  });
  // カードの外側をタップしたら「島をあるく」と同じ扱いで閉じる
  // （スマホでカードが画面を覆うため、外周をタップして島へ入れるようにする）
  intro.addEventListener("click", (e) => {
    if (e.target === intro) intro.hidden = true;
  });

  // ---------- モーダル ----------
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function linkBtn(label, href, external) {
    const a = el("a", "btn", label);
    a.href = href;
    if (external) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
    return a;
  }

  function buildWorkModal(work, card) {
    const idx = WORKS.indexOf(work);
    card.appendChild(el("p", "modal-eyebrow", `たからばこ ${idx + 1} / ${WORKS.length}`));
    card.appendChild(el("h2", null, work.title));
    const img = document.createElement("img");
    img.src = work.img;
    img.alt = work.alt;
    img.className = "modal-img";
    // 寸法が無いと読み込み完了の瞬間に本文が押し下げられる（CLS）。
    // 実寸は作品ごとに違うが、CSSで width:100%/height:auto にしているので
    // 比率さえ合っていれば場所取りとして機能する。
    img.width = work.imgW || 800;
    img.height = work.imgH || 800;
    card.appendChild(img);
    const ul = el("ul", "modal-lines");
    for (const line of work.lines) ul.appendChild(el("li", null, line));
    card.appendChild(ul);
    if (work.bodyTitle) card.appendChild(el("h3", "play-h", work.bodyTitle));
    if (work.body) for (const p of work.body) card.appendChild(el("p", "modal-body", p));
    if (work.link) card.appendChild(linkBtn(work.linkLabel, work.link, true));
    // まえ・つぎナビ
    const nav = el("div", "modal-nav");
    const prev = el("button", "nav-btn", "← まえの宝箱");
    const next = el("button", "nav-btn", "つぎの宝箱 →");
    prev.type = next.type = "button";
    prev.disabled = idx === 0;
    next.disabled = idx === WORKS.length - 1;
    prev.addEventListener("click", () => onActivate(WORKS[idx - 1].id, { via: "nav" }));
    next.addEventListener("click", () => onActivate(WORKS[idx + 1].id, { via: "nav" }));
    nav.appendChild(prev);
    nav.appendChild(next);
    card.appendChild(nav);
  }

  // 発注者が最初に見るブロック。島を歩かなくてもここで判断できるようにする
  function buildHireModal(card) {
    card.appendChild(el("p", "modal-eyebrow", "FOR CLIENTS"));
    card.appendChild(el("h2", null, HIRE.title));
    card.appendChild(el("p", "modal-body", HIRE.lead));
    for (const block of [HIRE.canDo, HIRE.results]) {
      card.appendChild(el("h3", "play-h", block.h));
      const ul = el("ul", "modal-lines");
      for (const t of block.items) ul.appendChild(el("li", null, t));
      card.appendChild(ul);
    }
    card.appendChild(el("h3", "play-h", HIRE.policy.h));
    card.appendChild(el("p", "modal-body", HIRE.policy.text));
    card.appendChild(el("p", "modal-note", HIRE.note));
    card.appendChild(linkBtn(HIRE.cta.label, HIRE.cta.href));
    const more = el("button", "nav-btn", "🔒 機密情報の扱い／進め方を見る");
    more.type = "button";
    more.addEventListener("click", () => onActivate("trust", { via: "nav" }));
    card.appendChild(more);
  }

  function buildTrustModal(card) {
    card.appendChild(el("p", "modal-eyebrow", "TRUST"));
    card.appendChild(el("h2", null, TRUST.title));
    for (const sec of TRUST.sections) {
      card.appendChild(el("h3", "play-h", sec.h));
      const ul = el("ul", "modal-lines");
      for (const t of sec.items) ul.appendChild(el("li", null, t));
      card.appendChild(ul);
    }
    card.appendChild(el("p", "modal-note", TRUST.note));
    card.appendChild(linkBtn(TRUST.cta.label, TRUST.cta.href));
  }

  function buildAboutModal(card) {
    card.appendChild(el("p", "modal-eyebrow", "ABOUT"));
    card.appendChild(el("h2", null, ABOUT.title));
    for (const p of ABOUT.lead) card.appendChild(el("p", "modal-body", p));
    const grid = el("div", "about-grid");
    for (const pr of ABOUT.profiles) {
      const box = el("div", "about-card");
      box.appendChild(el("div", "about-icon", pr.icon));
      box.appendChild(el("h3", null, `${pr.en} — ${pr.role}`));
      box.appendChild(el("p", null, pr.text));
      grid.appendChild(box);
    }
    card.appendChild(grid);
  }

  function buildNewsModal(card) {
    card.appendChild(el("p", "modal-eyebrow", "NEWS"));
    card.appendChild(el("h2", null, "お知らせ"));
    const ul = el("ul", "news-list");
    for (const n of NEWS) {
      const li = el("li");
      li.appendChild(el("span", "news-date", n.date));
      li.appendChild(el("span", null, n.text));
      ul.appendChild(li);
    }
    card.appendChild(ul);
  }

  function buildInfoModal(card) {
    card.appendChild(el("p", "modal-eyebrow", "INFO"));
    card.appendChild(el("h2", null, "プロフィール・れんらく"));
    const table = el("table", "info-table");
    for (const row of INFO.rows) {
      const tr = el("tr");
      tr.appendChild(el("th", null, row.th));
      tr.appendChild(el("td", null, row.td));
      table.appendChild(tr);
    }
    card.appendChild(table);
    const links = el("div", "link-row");
    for (const l of INFO.links) links.appendChild(linkBtn(l.label, l.href, l.external));
    card.appendChild(links);
    if (INFO.refLinks?.length) {
      card.appendChild(el("h3", "play-h", "参考リンク"));
      const refs = el("ul", "ref-links");
      for (const l of INFO.refLinks) {
        const li = el("li");
        const a = el("a", null, l.label);
        a.href = l.href;
        if (l.external) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
        li.appendChild(a);
        refs.appendChild(li);
      }
      card.appendChild(refs);
    }
  }

  function buildNoteModal(card) {
    card.appendChild(el("p", "modal-eyebrow", "MESSAGE IN A BOTTLE"));
    card.appendChild(el("h2", null, NOTE.title));
    for (const p of NOTE.text) card.appendChild(el("p", "modal-body", p));
    card.appendChild(linkBtn(`📝 ${NOTE.linkLabel}`, NOTE.href, true));
  }

  function buildPlayModal(card) {
    card.appendChild(el("p", "modal-eyebrow", "HOW TO PLAY"));
    card.appendChild(el("h2", null, PLAY.title));
    for (const sec of PLAY.sections) {
      card.appendChild(el("h3", "play-h", sec.h));
      const ul = el("ul", "modal-lines");
      for (const item of sec.items) ul.appendChild(el("li", null, item));
      card.appendChild(ul);
    }
    card.appendChild(el("p", "modal-body", PLAY.footer));
  }

  function openModal(id) {
    closeModalNow(false);
    modalRoot.hidden = false;
    modalRoot.innerHTML = "";
    const scrim = el("div", "scrim");
    scrim.addEventListener("click", () => closeModal());
    const card = el("div", "modal-card");
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");
    // 名前の無いダイアログは支援技術に「ダイアログ」としか読まれない。
    // 中身を組んだ後で h2 に id を振り、aria-labelledby で結ぶ（下部で実施）。
    const closeBtn = el("button", "close-btn", "✕");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "とじる");
    closeBtn.addEventListener("click", () => closeModal());
    card.appendChild(closeBtn);

    const work = WORKS.find((w) => w.id === id);
    if (work) buildWorkModal(work, card);
    else if (id === "hire") buildHireModal(card);
    else if (id === "trust") buildTrustModal(card);
    else if (id === "about") buildAboutModal(card);
    else if (id === "news") buildNewsModal(card);
    else if (id === "info") buildInfoModal(card);
    else if (id === "note") buildNoteModal(card);
    else if (id === "play") buildPlayModal(card);

    modalRoot.appendChild(scrim);
    modalRoot.appendChild(card);
    modalOpenId = id;

    // 見出しをダイアログの名前にする
    const heading = card.querySelector("h2");
    if (heading) {
      heading.id = `modal-title-${id}`;
      card.setAttribute("aria-labelledby", heading.id);
    }

    // 開く前のフォーカス位置を覚えておき、閉じたら必ずそこへ戻す
    lastFocused = document.activeElement;
    closeBtn.focus({ preventScroll: true });

    // Tab がモーダルの外（背後のHUDや静的コンテンツ）へ抜けないよう輪にする
    card.addEventListener("keydown", (e) => {
      if (e.key !== "Tab") return;
      const items = card.querySelectorAll(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
  }

  function closeModalNow(notify) {
    if (modalOpenId == null) return;
    const closedId = modalOpenId;
    modalOpenId = null;
    modalRoot.hidden = true;
    modalRoot.innerHTML = "";
    // 閉じた後にフォーカスが body へ飛ぶと、キーボード操作の位置を見失う。
    // 元の要素が消えている・隠れている場合（3Dの「しらべる」ボタン経由など）は
    // 常に見えている「一覧」ボタンへ逃がす。
    const visible = (el) => el && document.contains(el) && el.offsetParent !== null;
    const back = visible(lastFocused) ? lastFocused : menuBtn;
    lastFocused = null;
    if (back) back.focus({ preventScroll: true });
    if (notify) onModalClosed(closedId);
  }
  function closeModal() {
    closeModalNow(true);
  }

  // ESCで閉じる
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (modalOpenId != null) closeModal();
      else if (!menu.hidden) closeMenu();
    }
  });

  // ---------- しらべるプロンプト ----------
  let promptShown = false;
  function showPrompt(label) {
    promptLabel.textContent = label;
    if (!promptShown) {
      promptEl.hidden = false;
      promptShown = true;
    }
  }
  function hidePrompt() {
    if (promptShown) {
      promptEl.hidden = true;
      promptShown = false;
    }
  }

  return {
    openModal,
    closeModal,
    showPrompt,
    hidePrompt,
    promptEl,
    openMenu,
    // 3D操作を止めるべきか（イントロ・メニュー・モーダルのどれかが開いている）
    isBlocked: () => !intro.hidden || !menu.hidden || modalOpenId != null,
    getModalOpenId: () => modalOpenId,
  };
}
