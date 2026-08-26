// ================================================================
// 島ワールドの構築（すべてThree.jsのプリミティブでモデリング）
// どうぶつの森風: 明るい彩度・丸いフォルム・トゥーンシェーディング
// ================================================================
import * as THREE from "../vendor/three.module.min.js";
import { WORKS } from "./data.js";

// ---- 共有マテリアル用の3段階グラデーション（トゥーンの陰影） ----
const gradientMap = (() => {
  const data = new Uint8Array([140, 200, 255]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
  tex.needsUpdate = true;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  return tex;
})();

export function toon(color) {
  return new THREE.MeshToonMaterial({ color, gradientMap });
}

// 乱数（配置を毎回同じにするためのシード付き）
let seed = 20260807;
function rnd() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}

function mesh(geo, mat, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, shadow = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.scale.set(sx, sy, sz);
  if (shadow) m.castShadow = true;
  return m;
}

// キャンバスに描いてテクスチャにする（看板・掲示板の文字など）
function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  // メモリ逼迫やcanvas無効化で null が返りうる。ここで落とすと島の生成が全滅するため、
  // 描けない場合は白いテクスチャで続行する（見た目は落ちるが島は起動する）。
  if (!ctx) return new THREE.Texture();
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ================================================================
// メイン: シーンに島一式を組み立てる
// ================================================================
export function buildWorld(scene) {
  const root = new THREE.Group();
  scene.add(root);
  const interactables = [];
  const colliders = [];
  const animated = []; // 毎フレーム動かすもの {update(t, dt)}

  const addCollider = (x, z, r) => colliders.push({ x, z, r });

  // ---------- 空（グラデーションのドーム） ----------
  const skyTex = canvasTexture(2, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#7ecdf5");
    g.addColorStop(0.55, "#bfe9ff");
    g.addColorStop(1, "#eafaff");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(150, 24, 12),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
  );
  root.add(sky);

  // ---------- 海（ドット模様がゆっくり流れる） ----------
  const seaTex = canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = "#3db3e3";
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    const arc = (x, y) => {
      ctx.beginPath();
      ctx.arc(x, y, 13, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    };
    arc(28, 36); arc(92, 20); arc(70, 78); arc(16, 102); arc(108, 108);
  });
  seaTex.wrapS = seaTex.wrapT = THREE.RepeatWrapping;
  seaTex.repeat.set(26, 26);
  const sea = mesh(
    new THREE.CircleGeometry(150, 48),
    new THREE.MeshBasicMaterial({ map: seaTex, color: "#bfeaff" }),
    { rx: -Math.PI / 2, y: -0.42, shadow: false }
  );
  root.add(sea);
  animated.push({ update: (t, dt) => { seaTex.offset.x += dt * 0.008; seaTex.offset.y += dt * 0.005; } });

  // 波打ちぎわの泡（脈動するリング）
  const foam = mesh(
    new THREE.RingGeometry(27.1, 28.4, 64),
    new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.55 }),
    { rx: -Math.PI / 2, y: -0.34, shadow: false }
  );
  const foam2 = mesh(
    new THREE.RingGeometry(28.9, 29.7, 64),
    new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.25 }),
    { rx: -Math.PI / 2, y: -0.36, shadow: false }
  );
  root.add(foam, foam2);
  animated.push({
    update: (t) => {
      const s = 1 + Math.sin(t * 1.4) * 0.012;
      foam.scale.set(s, s, 1);
      foam.material.opacity = 0.45 + Math.sin(t * 1.4) * 0.15;
    },
  });

  // ---------- 島（砂浜リング＋草地＋側面） ----------
  const sand = mesh(new THREE.CircleGeometry(27, 56), toon("#f2e2a4"), { rx: -Math.PI / 2, y: 0, shadow: false });
  sand.receiveShadow = true;
  const grass = mesh(new THREE.CircleGeometry(22.3, 56), toon("#74c94f"), { rx: -Math.PI / 2, y: 0.02, shadow: false });
  grass.receiveShadow = true;
  const skirt = mesh(new THREE.CylinderGeometry(27, 28.6, 2.6, 56, 1, true), toon("#e0c489"), { y: -1.3, shadow: false });
  root.add(sand, grass, skirt);

  // 草地の濃い斑点（のっぺり防止）
  const patchMat = toon("#63bd41");
  for (let i = 0; i < 14; i++) {
    const r = 3 + rnd() * 17;
    const a = rnd() * Math.PI * 2;
    const p = mesh(new THREE.CircleGeometry(0.8 + rnd() * 1.6, 20), patchMat, {
      x: Math.cos(a) * r, z: Math.sin(a) * r, y: 0.035, rx: -Math.PI / 2, shadow: false,
    });
    p.receiveShadow = true;
    root.add(p);
  }

  // ---------- 雲（ぷかぷか漂う） ----------
  const cloudMat = new THREE.MeshToonMaterial({ color: "#ffffff", gradientMap });
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    const s = 1.6 + rnd() * 1.6;
    g.add(mesh(new THREE.SphereGeometry(s, 14, 10), cloudMat, { shadow: false }));
    g.add(mesh(new THREE.SphereGeometry(s * 0.72, 12, 9), cloudMat, { x: s * 0.95, y: -s * 0.12, shadow: false }));
    g.add(mesh(new THREE.SphereGeometry(s * 0.6, 12, 9), cloudMat, { x: -s * 0.9, y: -s * 0.1, shadow: false }));
    g.position.set(-70 + rnd() * 140, 22 + rnd() * 9, -55 + rnd() * 110);
    const speed = 0.5 + rnd() * 0.7;
    root.add(g);
    animated.push({
      update: (t, dt) => {
        g.position.x += dt * speed;
        if (g.position.x > 90) g.position.x = -90;
      },
    });
  }

  // ---------- 一軒家（島の主の住まい → わたしのこと） ----------
  const house = new THREE.Group();
  house.position.set(-8, 0, -8);
  house.rotation.y = 0.55; // 玄関を島の中心へ向ける
  // 壁
  const wall = mesh(new THREE.BoxGeometry(6, 3.6, 5), toon("#fff3dd"), { y: 1.8 });
  wall.receiveShadow = true;
  house.add(wall);
  // 屋根（四角錐）
  house.add(mesh(new THREE.ConeGeometry(4.7, 2.6, 4), toon("#e8734a"), { y: 4.9, ry: Math.PI / 4 }));
  // えんとつ＋のぼる煙（ふわふわ循環）
  house.add(mesh(new THREE.BoxGeometry(0.7, 1.5, 0.7), toon("#b56548"), { x: 1.5, y: 4.9, z: -0.9 }));
  const puffs = [];
  for (let i = 0; i < 3; i++) {
    const smokeMat = new THREE.MeshToonMaterial({ color: "#f2f1ec", gradientMap, transparent: true, opacity: 0.4 });
    const s = mesh(new THREE.SphereGeometry(0.26, 10, 8), smokeMat, { x: 1.5, y: 5.9, z: -0.9, shadow: false });
    house.add(s);
    puffs.push({ s, ph: i / 3 });
  }
  animated.push({
    update: (t) => {
      for (const p of puffs) {
        const k = (t * 0.35 + p.ph) % 1;
        p.s.position.y = 5.9 + k * 2.0;
        p.s.position.x = 1.5 + Math.sin((t + p.ph * 9) * 1.2) * 0.14;
        p.s.scale.setScalar(0.55 + k * 1.2);
        p.s.material.opacity = 0.4 * (1 - k);
      }
    },
  });
  // 窓 ×2
  for (const wx of [-1.8, 1.8]) {
    house.add(mesh(new THREE.BoxGeometry(0.95, 0.95, 0.12), toon("#ffffff"), { x: wx, y: 2.1, z: 2.51 }));
    house.add(mesh(new THREE.BoxGeometry(0.72, 0.72, 0.14), toon("#bfe3ff"), { x: wx, y: 2.1, z: 2.52 }));
  }
  // ドア（ヒンジ付き = 開くアニメの回転軸）
  const doorHinge = new THREE.Group();
  doorHinge.position.set(-0.55, 0, 2.56); // 左端が軸
  const door = mesh(new THREE.BoxGeometry(1.1, 1.95, 0.12), toon("#8a5a33"), { x: 0.55, y: 1.0 });
  const knob = mesh(new THREE.SphereGeometry(0.07, 10, 8), toon("#f4c542"), { x: 0.92, y: 1.0, z: 0.09 });
  doorHinge.add(door, knob);
  house.add(doorHinge);
  // 玄関前の石
  house.add(mesh(new THREE.CylinderGeometry(0.85, 0.9, 0.12, 18), toon("#cfcabb"), { y: 0.06, z: 3.3 }));
  root.add(house);
  addCollider(-8, -8, 3.9);

  // ---------- 郵便ポスト（→ プロフィール・れんらく） ----------
  const mailbox = new THREE.Group();
  mailbox.position.set(-3.4, 0, -4.2);
  mailbox.rotation.y = 0.5;
  mailbox.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.95, 10), toon("#8a5a33"), { y: 0.48 }));
  mailbox.add(mesh(new THREE.BoxGeometry(0.6, 0.42, 0.42), toon("#e05656"), { y: 1.1 }));
  mailbox.add(mesh(new THREE.CircleGeometry(0.13, 14), new THREE.MeshToonMaterial({ color: "#fff8ec", gradientMap }), { y: 1.1, z: 0.215 }));
  // 小さな旗
  mailbox.add(mesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), toon("#f4c542"), { x: 0.33, y: 1.35 }));
  mailbox.add(mesh(new THREE.BoxGeometry(0.16, 0.12, 0.03), toon("#f4c542"), { x: 0.4, y: 1.47 }));
  root.add(mailbox);
  addCollider(-3.4, -4.2, 0.55);

  // ---------- 掲示板（→ お知らせ） ----------
  const board = new THREE.Group();
  board.position.set(6.5, 0, -4.5);
  board.rotation.y = Math.atan2(-6.5, 4.5);
  for (const px of [-0.95, 0.95]) {
    board.add(mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.5, 10), toon("#8a5a33"), { x: px, y: 0.75 }));
  }
  board.add(mesh(new THREE.BoxGeometry(2.2, 1.25, 0.1), toon("#b98a55"), { y: 1.55 }));
  const boardTex = canvasTexture(512, 288, (ctx, w, h) => {
    ctx.fillStyle = "#f8eed6";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#5b4632";
    ctx.font = "bold 56px 'Hiragino Maru Gothic ProN', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("けいじばん", w / 2, 78);
    // ピンで留めた紙
    const paper = (x, y, rot) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-70, -45, 140, 90);
      ctx.fillStyle = "#e05656";
      ctx.beginPath();
      ctx.arc(0, -38, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#d8cbb2";
      ctx.lineWidth = 4;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-52, -12 + i * 22);
        ctx.lineTo(52, -12 + i * 22);
        ctx.stroke();
      }
      ctx.restore();
    };
    paper(140, 185, -0.06);
    paper(372, 185, 0.05);
  });
  board.add(mesh(new THREE.PlaneGeometry(2.05, 1.12), new THREE.MeshBasicMaterial({ map: boardTex }), { y: 1.55, z: 0.06, shadow: false }));
  root.add(board);
  addCollider(6.5, -4.5, 1.3);

  // ---------- 看板（→ あそびかた）スポーン地点そば ----------
  const sign = new THREE.Group();
  sign.position.set(3.4, 0, 9.2);
  sign.rotation.y = Math.atan2(1.5 - 3.4, 12 - 9.2); // スポーン(1.5,12)の方を向く
  sign.add(mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.15, 10), toon("#8a5a33"), { y: 0.57 }));
  const signTex = canvasTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = "#b98a55";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#8a5a33";
    ctx.fillRect(0, 0, w, 14);
    ctx.fillRect(0, h - 14, w, 14);
    ctx.fillStyle = "#fff8ec";
    ctx.textAlign = "center";
    ctx.font = "bold 62px 'Hiragino Maru Gothic ProN', sans-serif";
    ctx.fillText("SHOKEI ISLAND", w / 2, 105);
    ctx.font = "bold 44px 'Hiragino Maru Gothic ProN', sans-serif";
    ctx.fillText("たからばこを あけてみてね", w / 2, 185);
  });
  sign.add(mesh(new THREE.BoxGeometry(2.3, 1.15, 0.09), toon("#b98a55"), { y: 1.45 }));
  sign.add(mesh(new THREE.PlaneGeometry(2.18, 1.05), new THREE.MeshBasicMaterial({ map: signTex }), { y: 1.45, z: 0.055, shadow: false }));
  root.add(sign);
  addCollider(3.4, 9.2, 0.8);

  // ---------- ボトルメール（浜辺 → note） ----------
  const bottle = new THREE.Group();
  bottle.position.set(10.5, 0.18, 20.5);
  bottle.rotation.set(Math.PI / 2 - 0.15, 0.9, 0);
  const glassMat = new THREE.MeshToonMaterial({ color: "#bfe8f5", gradientMap, transparent: true, opacity: 0.75 });
  bottle.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.55, 14), glassMat, {}));
  bottle.add(mesh(new THREE.CylinderGeometry(0.07, 0.12, 0.16, 12), glassMat, { y: 0.35 }));
  bottle.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.1, 10), toon("#c98d4f"), { y: 0.44 }));
  bottle.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.4, 10), new THREE.MeshToonMaterial({ color: "#fffdf2", gradientMap }), {}));
  root.add(bottle);
  addCollider(10.5, 20.5, 0.5);

  // ---------- 宝箱（→ 作品。件数は WORKS に追従する） ----------
  const chestPositions = [
    [13, 2], [16.5, -2.5], [17.5, -8], [13.5, -12.5],
    [6, 12.5], [-0.5, 14.5], [-7, 13],
    [-13.5, 8], [-16.5, 1.5], [-15, -5],
    [-11, -13.5], [-5.5, -17], [2.5, -18],
  ];
  const chestById = new Map();
  // 作品を増やしたのに座標を足し忘れると chestPositions[i] が undefined になり、
  // 分割代入で throw して島ごと起動しなくなる。座標が尽きたら円周上に自動配置する。
  const fallbackChestPos = (i) => {
    const a = (i / Math.max(1, WORKS.length)) * Math.PI * 2;
    return [Math.cos(a) * 19, Math.sin(a) * 19];
  };
  WORKS.forEach((work, i) => {
    const [cx, cz] = chestPositions[i] ?? fallbackChestPos(i);
    const chest = buildChest();
    chest.group.position.set(cx, 0, cz);
    chest.group.rotation.y = Math.atan2(-cx, -cz); // 正面を島の中心へ
    root.add(chest.group);
    addCollider(cx, cz, 0.95);
    chestById.set(work.id, chest);
    interactables.push({
      id: work.id,
      label: `たからばこ「${work.title}」`,
      obj: chest.group,
      anim: "chest",
      hinge: chest.hinge,
      radius: 2.3,
    });
  });

  // ---------- 木・岩・花（にぎやかし） ----------
  const palmAngles = [0.25, 1.2, 2.6, 3.5, 4.4, 5.5];
  for (const a of palmAngles) {
    const r = 23.6 + rnd() * 1.4;
    const p = buildPalm();
    p.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    p.rotation.y = rnd() * Math.PI * 2;
    root.add(p);
    addCollider(p.position.x, p.position.z, 0.6);
  }
  const treeSpots = [
    [-3, -19], [8, -17], [19.5, 5.5], [-18.5, -9.5], [-17, 11], [-9, 18.5], [3, 20], [12, 17],
  ];
  for (const [tx, tz] of treeSpots) {
    const tr = buildTree();
    tr.position.set(tx, 0, tz);
    tr.rotation.y = rnd() * Math.PI * 2;
    root.add(tr);
    addCollider(tx, tz, 0.75);
  }
  const rockSpots = [[11, 8.5], [-12, -1], [1, -14], [20, -13]];
  for (const [rx2, rz2] of rockSpots) {
    const rock = mesh(
      new THREE.IcosahedronGeometry(0.55 + rnd() * 0.4, 0),
      toon("#b9c0c4"),
      { x: rx2, y: 0.3, z: rz2, ry: rnd() * 3, sy: 0.7 }
    );
    root.add(rock);
    addCollider(rx2, rz2, 0.85);
  }
  // 花
  const petalColors = ["#ff8fb0", "#ffd166", "#ffffff", "#ff9a62"];
  for (let i = 0; i < 12; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 4 + rnd() * 16;
    const fx = Math.cos(a) * r;
    const fz = Math.sin(a) * r;
    if (colliders.some((c) => (c.x - fx) ** 2 + (c.z - fz) ** 2 < (c.r + 0.8) ** 2)) continue;
    root.add(buildFlower(fx, fz, petalColors[i % petalColors.length]));
  }

  // ---------- チョウチョ（花のまわりをひらひら） ----------
  const butterflySpots = [
    { cx: 5.5, cz: -9, color: "#ffd166", rx: 4.5, rz: 3.5, ph: 0 },
    { cx: -10, cz: 5.5, color: "#ff9ad5", rx: 3.8, rz: 4.6, ph: 2.1 },
  ];
  for (const b of butterflySpots) {
    const fly = new THREE.Group();
    const wingMat = new THREE.MeshToonMaterial({ color: b.color, gradientMap, side: THREE.DoubleSide });
    const wingGeo = new THREE.CircleGeometry(0.16, 8);
    const hingeL = new THREE.Group();
    const hingeR = new THREE.Group();
    const wl = new THREE.Mesh(wingGeo, wingMat);
    wl.position.x = -0.15;
    wl.scale.set(0.75, 1.1, 1);
    const wr = wl.clone();
    wr.position.x = 0.15;
    hingeL.add(wl);
    hingeR.add(wr);
    const bodyB = mesh(new THREE.CapsuleGeometry(0.03, 0.14, 3, 6), toon("#4a3423"), { rx: Math.PI / 2, shadow: false });
    fly.add(hingeL, hingeR, bodyB);
    fly.rotation.x = -1.1; // ほぼ水平に寝かせて上から見える向きに
    const holder = new THREE.Group();
    holder.add(fly);
    root.add(holder);
    let px = b.cx;
    let pz = b.cz;
    animated.push({
      update: (t) => {
        const x = b.cx + Math.sin(t * 0.31 + b.ph) * b.rx;
        const z = b.cz + Math.cos(t * 0.23 + b.ph * 1.7) * b.rz;
        holder.position.set(x, 0.85 + Math.sin(t * 1.9 + b.ph) * 0.3, z);
        holder.rotation.y = Math.atan2(x - px, z - pz);
        px = x;
        pz = z;
        const flap = Math.sin(t * 20) * 0.85;
        hingeL.rotation.y = flap;
        hingeR.rotation.y = -flap;
      },
    });
  }

  // ---------- 敷石の小道（スポーン → 家 / 宝箱エリア） ----------
  const stoneMat = toon("#d9d3c4");
  const paths = [
    [[1.5, 10.5], [0, 4], [-4.5, -3.5], [-6.8, -5.6]], // 家へ
    [[1.5, 10], [7, 6], [12, 2.5]], // 東の宝箱へ
    [[0.5, 10.5], [-6, 10.5], [-12, 7.5]], // 西の宝箱へ
  ];
  for (const path of paths) {
    for (let s = 0; s < path.length - 1; s++) {
      const [x1, z1] = path[s];
      const [x2, z2] = path[s + 1];
      const dist = Math.hypot(x2 - x1, z2 - z1);
      const n = Math.max(2, Math.round(dist / 1.5));
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const st = mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.08, 12), stoneMat, {
          x: x1 + (x2 - x1) * t + (rnd() - 0.5) * 0.3,
          y: 0.06,
          z: z1 + (z2 - z1) * t + (rnd() - 0.5) * 0.3,
          shadow: false,
        });
        st.receiveShadow = true;
        root.add(st);
      }
    }
  }

  // ---------- インタラクト対象の登録（宝箱以外） ----------
  interactables.push(
    { id: "about", label: "いえ — わたしのこと", obj: house, anim: "door", hinge: doorHinge, radius: 2.6, focusLocal: new THREE.Vector3(0, 0, 3.3) },
    { id: "news", label: "けいじばん — お知らせ", obj: board, anim: null, hinge: null, radius: 2.4 },
    { id: "info", label: "ポスト — プロフィール・れんらく", obj: mailbox, anim: null, hinge: null, radius: 2.2 },
    { id: "note", label: "ボトルメール — note", obj: bottle, anim: null, hinge: null, radius: 2.2 },
    { id: "play", label: "かんばん — あそびかた", obj: sign, anim: null, hinge: null, radius: 2.4 }
  );

  // ワールド座標を確定させ、当たり判定・接近判定用の位置を焼き込む
  root.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  for (const it of interactables) {
    if (it.focusLocal) {
      v.copy(it.focusLocal);
      it.obj.localToWorld(v);
    } else {
      it.obj.getWorldPosition(v);
    }
    it.x = v.x;
    it.z = v.z;
  }

  // 対象メッシュにIDを焼き込む（クリックのレイキャスト用）
  for (const it of interactables) {
    it.obj.traverse((o) => {
      if (o.isMesh) o.userData.iid = it.id;
    });
  }

  return { root, interactables, colliders, animated, bounds: { radius: 25.6 }, chestById };
}

// ---------------- 宝箱 ----------------
function buildChest() {
  const group = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(1.15, 0.62, 0.8), toon("#a5693c"), { y: 0.31 });
  const bandMat = toon("#6f4425");
  group.add(body);
  for (const bx of [-0.36, 0.36]) {
    group.add(mesh(new THREE.BoxGeometry(0.12, 0.66, 0.84), bandMat, { x: bx, y: 0.31 }));
  }
  // フタ（後端がヒンジ）
  const hinge = new THREE.Group();
  hinge.position.set(0, 0.62, -0.4);
  const lid = mesh(new THREE.BoxGeometry(1.15, 0.34, 0.8), toon("#b5794a"), { y: 0.17, z: 0.4 });
  for (const bx of [-0.36, 0.36]) {
    lid.add(mesh(new THREE.BoxGeometry(0.12, 0.36, 0.82), bandMat, { x: bx }));
  }
  hinge.add(lid);
  // 金具
  group.add(mesh(new THREE.BoxGeometry(0.18, 0.22, 0.07), toon("#f4c542"), { y: 0.58, z: 0.42 }));
  group.add(hinge);
  // 中身（開けたときに見えるキラキラの塊）
  const gold = mesh(new THREE.SphereGeometry(0.28, 12, 10), toon("#ffe08a"), { y: 0.55, sy: 0.5 });
  gold.visible = false;
  group.add(gold);
  return { group, hinge, gold };
}

// ---------------- ヤシの木 ----------------
function buildPalm() {
  const g = new THREE.Group();
  const trunk = mesh(new THREE.CylinderGeometry(0.16, 0.26, 2.7, 10), toon("#a8744a"), { y: 1.35, rz: 0.12 });
  g.add(trunk);
  const leafMat = toon("#4fae44");
  const topY = 2.85;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leaf = mesh(new THREE.SphereGeometry(0.85, 10, 8), leafMat, {
      x: Math.cos(a) * 0.75 + 0.3, y: topY, z: Math.sin(a) * 0.75,
      sx: 1.15, sy: 0.22, sz: 0.42,
    });
    leaf.rotation.y = -a;
    leaf.rotation.z = 0.25;
    g.add(leaf);
  }
  g.add(mesh(new THREE.SphereGeometry(0.14, 8, 8), toon("#8a5a33"), { x: 0.35, y: topY - 0.18, z: 0.1 }));
  g.add(mesh(new THREE.SphereGeometry(0.14, 8, 8), toon("#8a5a33"), { x: 0.18, y: topY - 0.2, z: -0.15 }));
  return g;
}

// ---------------- まるい木 ----------------
function buildTree() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.17, 0.22, 1.15, 10), toon("#8a5a33"), { y: 0.57 }));
  g.add(mesh(new THREE.SphereGeometry(0.95, 14, 11), toon("#58b64c"), { y: 1.75 }));
  g.add(mesh(new THREE.SphereGeometry(0.7, 12, 10), toon("#6fcf5a"), { x: 0.55, y: 1.5, z: 0.3 }));
  g.add(mesh(new THREE.SphereGeometry(0.6, 12, 10), toon("#6fcf5a"), { x: -0.5, y: 1.55, z: -0.25 }));
  return g;
}

// ---------------- 花 ----------------
function buildFlower(x, z, color) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.add(mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.28, 6), toon("#3f9c39"), { y: 0.14, shadow: false }));
  const petalMat = toon(color);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    g.add(mesh(new THREE.SphereGeometry(0.075, 8, 6), petalMat, {
      x: Math.cos(a) * 0.09, y: 0.32, z: Math.sin(a) * 0.09, shadow: false,
    }));
  }
  g.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), toon("#ffd166"), { y: 0.34, shadow: false }));
  return g;
}
