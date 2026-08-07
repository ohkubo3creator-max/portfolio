// ================================================================
// 島の主（プレイヤーキャラクター）
// 頭が大きい2頭身。服はブランドカラーのオレンジ
// ================================================================
import * as THREE from "../vendor/three.module.min.js";
import { toon } from "./world.js";

export function buildCharacter() {
  const group = new THREE.Group();

  const skin = toon("#ffd9b3");
  const shirt = toon("#ea6224");
  const pants = toon("#3d4e6b");
  const hairMat = toon("#4a3423");

  // からだ
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.36, 6, 14), shirt);
  body.position.y = 0.82;
  body.castShadow = true;
  group.add(body);

  // あたま
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.5;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 22, 18), skin);
  head.castShadow = true;
  headGroup.add(head);

  // かみのけ（上半分をかぶせる。前髪が目にかからない角度に）
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.49, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.42), hairMat);
  hair.position.y = 0.03;
  hair.rotation.x = -0.35; // うしろに流す
  headGroup.add(hair);
  // 前髪のふさ
  const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), hairMat);
  tuft.position.set(0.16, 0.32, 0.32);
  headGroup.add(tuft);

  // 顔（キャンバスに描いてプレーンで貼る）
  const faceCanvas = document.createElement("canvas");
  faceCanvas.width = faceCanvas.height = 256;
  const fc = faceCanvas.getContext("2d");
  // 目
  const eye = (x) => {
    fc.fillStyle = "#3a2b20";
    fc.beginPath();
    fc.ellipse(x, 120, 13, 20, 0, 0, Math.PI * 2);
    fc.fill();
    fc.fillStyle = "#ffffff";
    fc.beginPath();
    fc.arc(x + 4, 111, 5, 0, Math.PI * 2);
    fc.fill();
  };
  eye(86);
  eye(170);
  // くち（にっこり）
  fc.strokeStyle = "#a4552f";
  fc.lineWidth = 7;
  fc.lineCap = "round";
  fc.beginPath();
  fc.arc(128, 148, 26, Math.PI * 0.18, Math.PI * 0.82);
  fc.stroke();
  // ほっぺ
  fc.fillStyle = "rgba(255,140,120,0.45)";
  fc.beginPath();
  fc.arc(52, 152, 16, 0, Math.PI * 2);
  fc.fill();
  fc.beginPath();
  fc.arc(204, 152, 16, 0, Math.PI * 2);
  fc.fill();
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  // 顔は頭の球にぴったり沿う「曲面デカール」にする
  // （平面だと頭の内側に隠れたり、横から見ると浮いて見えるため）
  const face = new THREE.Mesh(
    new THREE.SphereGeometry(0.468, 24, 18, Math.PI / 2 - 0.62, 1.24, 0.62, 1.05),
    new THREE.MeshBasicMaterial({ map: faceTex, transparent: true, alphaTest: 0.05 })
  );
  headGroup.add(face);
  group.add(headGroup);

  // うで（肩がピボット）
  const makeArm = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(0.42 * side, 1.12, 0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.3, 4, 10), skin);
    arm.position.y = -0.25;
    arm.castShadow = true;
    pivot.add(arm);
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
