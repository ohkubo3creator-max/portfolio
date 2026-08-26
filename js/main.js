// ================================================================
// エントリポイント: 3Dワールド + キャラ操作 + インタラクション
// WebGLが使えない環境では、メニュー/モーダルだけで全内容が読める
// ================================================================
import * as THREE from "../vendor/three.module.min.js";
import { buildWorld } from "./world.js";
import { buildCharacter } from "./character.js";
import { initControls } from "./controls.js";
import { initUI } from "./ui.js";
import { IslandAudio } from "./audio.js";

const canvas = document.getElementById("scene");
const loader = document.getElementById("loader");

// ---------- サウンド（最初のユーザー操作で起動） ----------
// 音まわりが何かの理由で初期化できなくても、UI（＝全コンテンツへの到達経路）は
// 必ず立ち上げる。ここで throw させないことが最優先。
let audio;
try {
  audio = new IslandAudio();
} catch {
  audio = { enabled: false, unlock() {}, toggle() { return false; }, sfx() {} };
}
const unlockAudio = () => audio.unlock();
window.addEventListener("pointerdown", unlockAudio, { once: true });
window.addEventListener("keydown", unlockAudio, { once: true });

const soundBtn = document.getElementById("sound-btn");
function paintSoundBtn() {
  soundBtn.textContent = audio.enabled ? "🔊" : "🔇";
  soundBtn.setAttribute("aria-pressed", String(audio.enabled));
}
paintSoundBtn();
soundBtn.addEventListener("click", () => {
  audio.unlock();
  audio.toggle();
  paintSoundBtn();
});

// ---------- UI（3Dが失敗しても動くよう先に用意） ----------
// 3D側の実装は start() の中で差し替える。それまではモーダルを開くだけ
let activateImpl;
let closeChestImpl = () => {};
const ui = initUI({
  onActivate: (id, opts) => activateImpl(id, opts),
  onModalClosed: (id) => {
    audio.sfx("close");
    closeChestImpl(id);
  },
  onUi: (ev) => {
    if (ev === "menu") audio.sfx("paper");
  },
});
activateImpl = (id) => {
  audio.sfx("pop");
  ui.openModal(id);
};

// ---------- レンダラ（WebGL不可ならメニューだけのモードへ） ----------
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch (err) {
  document.body.classList.add("no3d");
  loader.hidden = true;
  document.getElementById("intro-note3d").hidden = false;
}

// 3D不可: イントロの「あるく」を隠してメニュー閲覧に誘導して終了
function fallbackTo2D() {
  document.body.classList.add("no3d");
  loader.hidden = true;
  const note = document.getElementById("intro-note3d");
  if (note) note.hidden = false;
  const walk = document.getElementById("intro-walk");
  if (walk) walk.hidden = true;
}

if (!renderer) {
  fallbackTo2D();
} else {
  // start() の途中で throw すると、ローダーが出たまま全画面を塞いで
  // 一覧にも到達できなくなる。失敗しても必ず2Dモードへ落とす。
  try {
    start();
  } catch (err) {
    console.error("3Dの初期化に失敗したため、一覧モードで表示します", err);
    fallbackTo2D();
  }
}

function start() {
  const isTouchLike = window.matchMedia("(pointer: coarse)").matches;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfeeff, 60, 150);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);

  // ---------- ライティング ----------
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x7ec850, 1.0));
  const sun = new THREE.DirectionalLight(0xfff1d6, 1.7);
  sun.position.set(24, 36, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(isTouchLike ? 1024 : 2048, isTouchLike ? 1024 : 2048);
  sun.shadow.camera.left = -34;
  sun.shadow.camera.right = 34;
  sun.shadow.camera.top = 34;
  sun.shadow.camera.bottom = -34;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 100;
  sun.shadow.bias = -0.0006;
  scene.add(sun);

  // ---------- ワールドとキャラ ----------
  const world = buildWorld(scene);
  const interactableById = new Map(world.interactables.map((it) => [it.id, it]));

  const chara = buildCharacter();
  const charPos = new THREE.Vector3(1.5, 0, 12);
  let charAngle = Math.PI; // -z（島の中心）を向く
  chara.group.position.copy(charPos);
  chara.group.rotation.y = charAngle;
  chara.group.traverse((o) => (o.userData.noRay = true)); // タップ判定から除外
  scene.add(chara.group);

  // ---------- カメラ追従 ----------
  const camOffset = new THREE.Vector3(0, 8.4, 10.8);
  const camPos = charPos.clone().add(camOffset);
  camera.position.copy(camPos);
  camera.lookAt(charPos.x, charPos.y + 1.4, charPos.z);

  // ---------- 入力 ----------
  const controls = initControls({
    canvas,
    joyRoot: document.getElementById("joystick"),
    joyBase: document.getElementById("joy-base"),
    joyKnob: document.getElementById("joy-knob"),
    isBlocked: () => ui.isBlocked(),
    onTap: handleTap,
  });

  // ---------- 状態 ----------
  const SPEED = 5.4;
  let walkTarget = null; // {x,z} タップ移動先
  let pendingId = null; // 到着したら開く対象
  let stallTime = 0; // 目的地に向かっているのに進めていない時間
  const prevPos = new THREE.Vector2(charPos.x, charPos.z);
  let strideAcc = 0; // 足音・土ぼこり用の歩幅カウンタ
  let lastPromptId = null;

  // ---------- 土ぼこり（歩くと足元にふわっと） ----------
  const dusts = [];
  const dustGeo = new THREE.SphereGeometry(0.07, 8, 6);
  function spawnDust() {
    const mat = new THREE.MeshToonMaterial({ color: 0xe9e0cc, transparent: true, opacity: 0.55 });
    const m = new THREE.Mesh(dustGeo, mat);
    m.position.set(
      charPos.x - Math.sin(charAngle) * 0.28 + (Math.random() - 0.5) * 0.16,
      0.07,
      charPos.z - Math.cos(charAngle) * 0.28 + (Math.random() - 0.5) * 0.16
    );
    scene.add(m);
    dusts.push({ m, life: 0 });
    if (dusts.length > 10) {
      const old = dusts.shift();
      scene.remove(old.m);
      old.m.material.dispose();
    }
  }
  function updateDusts(dt) {
    for (let i = dusts.length - 1; i >= 0; i--) {
      const d = dusts[i];
      d.life += dt;
      d.m.position.y += dt * 0.5;
      const s = 1 + d.life * 2.2;
      d.m.scale.setScalar(s);
      d.m.material.opacity = 0.55 * Math.max(0, 1 - d.life / 0.45);
      if (d.life > 0.45) {
        scene.remove(d.m);
        d.m.material.dispose();
        dusts.splice(i, 1);
      }
    }
  }
  let nearestId = null;
  let openedChestId = null; // 開きっぱなしの宝箱/ドア
  const tweens = [];
  const sparkles = [];
  const clock = new THREE.Clock();

  // ---------- ヘルパ ----------
  // owner を渡すと、同じ owner の走行中 tween を捨ててから登録する
  // （宝箱の開閉が連打されたとき、古い close の完了処理が後から走って
  //   「開いているのに中身が消える」競合を防ぐ）
  function tween(dur, fn, done, owner) {
    if (owner != null) {
      for (let i = tweens.length - 1; i >= 0; i--) {
        if (tweens[i].owner === owner) tweens.splice(i, 1);
      }
    }
    tweens.push({ t: 0, dur, fn, done, owner });
  }
  const easeOutBack = (x) => 1 + 2.7 * Math.pow(x - 1, 3) + 1.7 * Math.pow(x - 1, 2);
  const easeOut = (x) => 1 - Math.pow(1 - x, 3);

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hitPoint = new THREE.Vector3();

  function handleTap(cx, cy) {
    ndc.set((cx / window.innerWidth) * 2 - 1, -(cy / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    // いちばん手前のヒットだけを見る（木の後ろの宝箱が「透けて」反応しないように）
    const hits = raycaster.intersectObjects(world.root.children, true);
    let first = null;
    for (const h of hits) {
      if (h.object.userData.noRay) continue; // 自分のキャラは無視
      first = h;
      break;
    }
    const iid = first?.object.userData.iid;
    if (iid) {
      const it = interactableById.get(iid);
      const d = Math.hypot(charPos.x - it.x, charPos.z - it.z);
      if (d <= it.radius + 0.4) {
        activate(iid, { via: "walk" });
      } else {
        // 遠い → そこまで歩いてから開く
        setWalkTargetToward(it);
        pendingId = iid;
      }
      return;
    }
    // 地面タップ → そこへ歩く
    if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
      const r = Math.hypot(hitPoint.x, hitPoint.z);
      const max = world.bounds.radius;
      if (r > max) {
        hitPoint.multiplyScalar(max / r);
      }
      // 目的地が障害物の中なら、その円の外へずらして届く場所にする
      for (const c of world.colliders) {
        const dx = hitPoint.x - c.x;
        const dz = hitPoint.z - c.z;
        const rr = c.r + 0.5;
        const d2 = dx * dx + dz * dz;
        if (d2 < rr * rr) {
          const d = Math.sqrt(d2) || 1;
          hitPoint.x = c.x + (dx / d) * rr;
          hitPoint.z = c.z + (dz / d) * rr;
        }
      }
      walkTarget = { x: hitPoint.x, z: hitPoint.z };
      pendingId = null;
    }
  }

  function setWalkTargetToward(it) {
    // 対象の少し手前（キャラ側）を目的地にする
    const dx = charPos.x - it.x;
    const dz = charPos.z - it.z;
    const d = Math.hypot(dx, dz) || 1;
    const stop = Math.max(it.radius - 0.7, 1.0);
    walkTarget = { x: it.x + (dx / d) * stop, z: it.z + (dz / d) * stop };
  }

  // ---------- 開ける/閉じる ----------
  activateImpl = (id, opts) => activate(id, opts);
  closeChestImpl = (id) => closeChestFor(id);

  function activate(id, { via } = {}) {
    const it = interactableById.get(id);
    walkTarget = null;
    pendingId = null;
    if (it && it.anim && openedChestId !== id) {
      audio.sfx(it.anim === "chest" ? "chest" : "door");
      closeChestFor(openedChestId); // 前のを閉じる
      openedChestId = id;
      const hinge = it.hinge;
      const from = 0;
      const to = it.anim === "chest" ? -1.9 : -1.5; // フタ / ドア
      const axis = it.anim === "chest" ? "x" : "y";
      tween(0.45, (k) => {
        hinge.rotation[axis] = from + (to - from) * easeOutBack(k);
      }, null, id);
      if (it.anim === "chest") {
        const gold = world.chestById.get(id)?.gold;
        if (gold) gold.visible = true;
        spawnSparkles(it.x, 1.0, it.obj.position.z ?? 0, it);
      }
      // 歩いて開けたときだけ、開く動きを見せてからモーダル
      setTimeout(() => ui.openModal(id), via === "walk" ? 380 : 0);
    } else {
      audio.sfx("pop");
      ui.openModal(id);
    }
  }

  function closeChestFor(id) {
    if (!id || openedChestId !== id) {
      // モーダルの「つぎの宝箱」ナビで別IDに切り替わった場合も、開いてる箱は閉じる
      if (id == null && openedChestId) id = openedChestId;
      else if (!id) return;
    }
    const it = interactableById.get(id);
    if (!it || !it.anim) {
      openedChestId = null;
      return;
    }
    const hinge = it.hinge;
    const axis = it.anim === "chest" ? "x" : "y";
    const from = hinge.rotation[axis];
    tween(0.3, (k) => {
      hinge.rotation[axis] = from * (1 - easeOut(k));
    }, () => {
      const gold = world.chestById.get(id)?.gold;
      if (gold) gold.visible = false;
    }, id);
    if (openedChestId === id) openedChestId = null;
  }

  // ---------- キラキラ ----------
  function spawnSparkles(x, y, z, it) {
    const wx = it.x;
    const wz = it.z;
    const n = 16;
    const pos = new Float32Array(n * 3);
    const vel = [];
    for (let i = 0; i < n; i++) {
      pos[i * 3] = wx;
      pos[i * 3 + 1] = 0.9;
      pos[i * 3 + 2] = wz;
      vel.push({
        x: (Math.random() - 0.5) * 2.2,
        y: 2.2 + Math.random() * 2.4,
        z: (Math.random() - 0.5) * 2.2,
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffe066,
      size: 0.16,
      transparent: true,
      opacity: 1,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    scene.add(pts);
    sparkles.push({ pts, vel, life: 0 });
  }

  function updateSparkles(dt) {
    for (let i = sparkles.length - 1; i >= 0; i--) {
      const s = sparkles[i];
      s.life += dt;
      const arr = s.pts.geometry.attributes.position.array;
      for (let k = 0; k < s.vel.length; k++) {
        arr[k * 3] += s.vel[k].x * dt;
        arr[k * 3 + 1] += s.vel[k].y * dt;
        arr[k * 3 + 2] += s.vel[k].z * dt;
        s.vel[k].y -= 6 * dt; // 重力
      }
      s.pts.geometry.attributes.position.needsUpdate = true;
      s.pts.material.opacity = Math.max(0, 1 - s.life / 0.9);
      if (s.life > 0.9) {
        scene.remove(s.pts);
        s.pts.geometry.dispose();
        s.pts.material.dispose();
        sparkles.splice(i, 1);
      }
    }
  }

  // ---------- プロンプト（近くの対象を「しらべる」） ----------
  ui.promptEl.addEventListener("click", () => {
    if (nearestId) activate(nearestId, { via: "walk" });
  });
  window.addEventListener("keydown", (e) => {
    if (ui.isBlocked()) return;
    // ボタン等にフォーカスがある時は、そのキーは本来の操作（ボタンの起動）に譲る。
    // ここで奪うと「一覧」にフォーカスしてSpaceを押しても開かない、という事故になる。
    const t = e.target;
    if (t && t !== document.body && t.closest && t.closest("button, a, [tabindex]")) return;
    if ((e.code === "Space" || e.code === "Enter" || e.code === "KeyE") && nearestId) {
      e.preventDefault();
      activate(nearestId, { via: "walk" });
    }
  });

  // ---------- リサイズ ----------
  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  resize();

  // ---------- メインループ ----------
  const moveDir = new THREE.Vector3();
  let firstFrame = true;

  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    // --- 入力 → 移動 ---
    let speed01 = 0;
    if (!ui.isBlocked()) {
      const mv = controls.getMove();
      if (mv.x !== 0 || mv.z !== 0) {
        walkTarget = null;
        pendingId = null;
        moveDir.set(mv.x, 0, mv.z);
      } else if (walkTarget) {
        const dx = walkTarget.x - charPos.x;
        const dz = walkTarget.z - charPos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.35) {
          walkTarget = null;
          if (pendingId) {
            const id = pendingId;
            pendingId = null;
            activate(id, { via: "walk" });
          }
          moveDir.set(0, 0, 0);
        } else {
          moveDir.set(dx / d, 0, dz / d);
        }
      } else {
        moveDir.set(0, 0, 0);
      }

      const len = moveDir.length();
      if (len > 0.01) {
        speed01 = Math.min(1, len);
        charPos.x += moveDir.x * SPEED * speed01 * dt;
        charPos.z += moveDir.z * SPEED * speed01 * dt;

        // 歩幅ごとに足音＋土ぼこり
        strideAcc += SPEED * speed01 * dt;
        if (strideAcc > 0.85) {
          strideAcc = 0;
          audio.sfx("step");
          if (!reduceMotion) spawnDust();
        }

        // 当たり判定（円コライダから押し出し）
        for (const c of world.colliders) {
          const dx = charPos.x - c.x;
          const dz = charPos.z - c.z;
          const rr = c.r + 0.42;
          const d2 = dx * dx + dz * dz;
          if (d2 < rr * rr && d2 > 0.0001) {
            const d = Math.sqrt(d2);
            charPos.x = c.x + (dx / d) * rr;
            charPos.z = c.z + (dz / d) * rr;
          }
        }
        // 島の外へは出られない
        const r = Math.hypot(charPos.x, charPos.z);
        if (r > world.bounds.radius) {
          charPos.x *= world.bounds.radius / r;
          charPos.z *= world.bounds.radius / r;
        }

        // 向きをなめらかに回す
        const target = Math.atan2(moveDir.x, moveDir.z);
        let diff = target - charAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        charAngle += diff * Math.min(1, dt * 12);
      }

      // 目的地があるのに押し出しで進めない場合の脱出
      // （障害物の中を目的地にタップした等。歩き続けを防ぐ）
      if (walkTarget) {
        const moved = Math.hypot(charPos.x - prevPos.x, charPos.z - prevPos.y);
        if (moved < SPEED * dt * 0.15) stallTime += dt;
        else stallTime = 0;
        if (stallTime > 0.5) {
          stallTime = 0;
          const id = pendingId;
          walkTarget = null;
          pendingId = null;
          if (id) {
            const it = interactableById.get(id);
            // 対象のすぐそばまでは来ている → そのまま開いてあげる
            if (it && Math.hypot(charPos.x - it.x, charPos.z - it.z) <= it.radius + 0.9) {
              activate(id, { via: "walk" });
            }
          }
        }
      } else {
        stallTime = 0;
      }
      prevPos.set(charPos.x, charPos.z);
    }

    chara.group.position.x = charPos.x;
    chara.group.position.z = charPos.z;
    chara.group.rotation.y = charAngle;
    chara.update(dt, speed01, t);

    // --- 近接インタラクト判定 ---
    let best = null;
    let bestD = Infinity;
    for (const it of world.interactables) {
      const d = Math.hypot(charPos.x - it.x, charPos.z - it.z);
      if (d <= it.radius && d < bestD) {
        best = it;
        bestD = d;
      }
    }
    if (!ui.isBlocked() && best) {
      nearestId = best.id;
      if (best.id !== lastPromptId) {
        audio.sfx("ping"); // 近くに何かある合図
        lastPromptId = best.id;
      }
      ui.showPrompt(best.label);
    } else {
      nearestId = null;
      lastPromptId = null;
      ui.hidePrompt();
    }

    // --- カメラ追従 ---
    camPos.set(charPos.x + camOffset.x, camOffset.y, charPos.z + camOffset.z);
    camera.position.lerp(camPos, Math.min(1, dt * 4));
    camera.lookAt(charPos.x, 1.4, charPos.z);

    // --- 環境アニメーション ---
    if (!reduceMotion) {
      for (const a of world.animated) a.update(t, dt);
    }
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.dur);
      tw.fn(k);
      if (k >= 1) {
        tweens.splice(i, 1);
        tw.done && tw.done();
      }
    }
    updateSparkles(dt);
    updateDusts(dt);

    renderer.render(scene, camera);

    if (firstFrame) {
      firstFrame = false;
      loader.classList.add("done");
      setTimeout(() => (loader.hidden = true), 450);
    }
  });
}
