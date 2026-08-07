// ================================================================
// 島の主（プレイヤーキャラクター）
// 頭が大きい2頭身。本人イラスト（黒いくせ毛・にっこり閉じ目・
// ほっぺの赤み・白い歯の笑顔・クリーム色の上着×黒インナー）に寄せている
// ================================================================
import * as THREE from "../vendor/three.module.min.js";
import { toon } from "./world.js";

export function buildCharacter() {
  const group = new THREE.Group();

  const skin = toon("#ffd9b8");
  const jacket = toon("#f3ecd8"); // クリーム色の上着
  const inner = toon("#2e2e34"); // 黒いインナー
  const pants = toon("#3d4e6b");
  const hairMat = toon("#1d1a18"); // 黒髪

  // からだ（クリーム色の上着。前面の中央に黒インナーがのぞく）
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.36, 6, 14), jacket);
  body.position.y = 0.82;
  body.castShadow = true;
  group.add(body);
  // 胸元にのぞく黒インナー（Tシャツの襟元。横に広くつぶして帯状に）
  const innerPanel = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), inner);
  innerPanel.position.set(0, 1.07, 0.305);
  innerPanel.scale.set(1.9, 0.85, 0.5);
  group.add(innerPanel);

  // あたま
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.5;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 22, 18), skin);
  head.castShadow = true;
  headGroup.add(head);

  // かみのけ（黒いくせ毛。キャップ＋前髪と側頭のふさで波感を出す）
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.49, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.42), hairMat);
  hair.position.y = 0.03;
  hair.rotation.x = -0.35; // うしろに流す
  headGroup.add(hair);
  // くせ毛のふさ（前髪ぎわに凸凹をつくる）
  const tufts = [
    [0.0, 0.31, 0.36, 0.15], // 前髪（眉のすぐ上まで下ろす）
    [0.2, 0.29, 0.33, 0.13],
    [-0.2, 0.29, 0.33, 0.13],
    [0.34, 0.24, 0.22, 0.12],
    [-0.34, 0.24, 0.22, 0.12],
    [0.42, 0.14, 0.03, 0.12], // 耳の上
    [-0.42, 0.14, 0.03, 0.12],
    [0.1, 0.42, 0.18, 0.14], // 頭頂の毛流れ
    [-0.12, 0.4, 0.1, 0.13],
  ];
  for (const [tx, ty, tz, tr] of tufts) {
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(tr, 10, 8), hairMat);
    tuft.position.set(tx, ty, tz);
    headGroup.add(tuft);
  }

  // 顔（キャンバスに描いてプレーンで貼る）
  const faceCanvas = document.createElement("canvas");
  faceCanvas.width = faceCanvas.height = 256;
  const fc = faceCanvas.getContext("2d");
  // 本人イラストの表情: 眉＋にっこり閉じた目(∩)＋白い歯の大きな笑顔＋ほっぺ
  const INK = "#2b211a";
  fc.lineCap = "round";
  fc.lineJoin = "round";
  // ほっぺ（目より下・外側に。先に塗って線を上に重ねる）
  fc.fillStyle = "rgba(255,128,118,0.5)";
  fc.beginPath();
  fc.arc(46, 158, 17, 0, Math.PI * 2);
  fc.fill();
  fc.beginPath();
  fc.arc(210, 158, 17, 0, Math.PI * 2);
  fc.fill();
  // 眉（目の上の細い弧）
  fc.strokeStyle = INK;
  fc.lineWidth = 6;
  for (const x of [84, 172]) {
    fc.beginPath();
    fc.arc(x, 104, 19, Math.PI * 1.15, Math.PI * 1.85);
    fc.stroke();
  }
  // にっこり閉じた目（∩の弧）
  fc.lineWidth = 9;
  for (const x of [84, 172]) {
    fc.beginPath();
    fc.arc(x, 130, 16, Math.PI, Math.PI * 2);
    fc.stroke();
  }
  // 鼻（ちいさなカーブ）
  fc.lineWidth = 5;
  fc.beginPath();
  fc.arc(122, 140, 9, -Math.PI * 0.1, Math.PI * 0.55);
  fc.stroke();
  // くち（大きく開けた笑顔: 上に白い歯・中は赤み）
  const mx = 128;
  const my = 168;
  const mr = 30;
  fc.beginPath();
  fc.arc(mx, my, mr, 0, Math.PI); // 下半円 = 口の中
  fc.closePath();
  fc.fillStyle = "#e2666a";
  fc.fill();
  fc.save();
  fc.clip(); // 半円の内側だけに歯を描く
  fc.fillStyle = "#ffffff";
  fc.fillRect(mx - mr, my, mr * 2, 13);
  fc.restore();
  fc.lineWidth = 7;
  fc.strokeStyle = INK;
  fc.beginPath();
  fc.arc(mx, my, mr, 0, Math.PI);
  fc.closePath();
  fc.stroke();
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  // 顔は頭の球にぴったり沿う「曲面デカール」にする
  // （平面だと頭の内側に隠れたり、横から見ると浮いて見えるため）
  const face = new THREE.Mesh(
    new THREE.SphereGeometry(0.468, 24, 18, Math.PI / 2 - 0.62, 1.24, 0.95, 1.0),
    new THREE.MeshBasicMaterial({ map: faceTex, transparent: true, alphaTest: 0.05 })
  );
  headGroup.add(face);
  group.add(headGroup);

  // うで（肩がピボット。上着の長袖＋手のひら）
  const makeArm = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(0.42 * side, 1.12, 0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.3, 4, 10), jacket);
    arm.position.y = -0.25;
    arm.castShadow = true;
    pivot.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), skin);
    hand.position.y = -0.46;
    hand.castShadow = true;
    pivot.add(hand);
    group.add(pivot);
    return pivot;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // あし（つけねがピボット）
  const makeLeg = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(0.17 * side, 0.52, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.26, 4, 10), pants);
    leg.position.y = -0.22;
    leg.castShadow = true;
    pivot.add(leg);
    // くつ
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), toon("#8a5a33"));
    shoe.position.set(0, -0.42, 0.04);
    shoe.scale.set(1, 0.7, 1.3);
    shoe.castShadow = true;
    pivot.add(shoe);
    group.add(pivot);
    return pivot;
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  let walkPhase = 0;

  // speed01: 0(停止)〜1(全速) / t: 経過秒
  function update(dt, speed01, t) {
    walkPhase += dt * (3 + 11 * speed01);
    const swing = Math.sin(walkPhase) * 0.85 * speed01;
    armL.rotation.x = swing;
    armR.rotation.x = -swing;
    legL.rotation.x = -swing;
    legR.rotation.x = swing;
    // 歩くと少し弾む・止まると呼吸
    const bob = Math.abs(Math.sin(walkPhase)) * 0.06 * speed01;
    const breathe = Math.sin(t * 2.2) * 0.012 * (1 - speed01);
    group.position.y = bob;
    body.scale.y = 1 + breathe;
    headGroup.rotation.z = Math.sin(walkPhase * 0.5) * 0.04 * speed01;
  }

  return { group, update };
}
