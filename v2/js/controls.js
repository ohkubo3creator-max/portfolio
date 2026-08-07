// ================================================================
// 入力まわり: キーボード(WASD/矢印) + タッチジョイスティック + タップ検出
// 画面の上方向 = ワールドの-z（カメラは固定アングルで追従）
// ================================================================

export function initControls({ canvas, joyRoot, joyBase, joyKnob, isBlocked, onTap }) {
  const keys = new Set();
  const joy = { active: false, id: null, cx: 0, cy: 0, x: 0, y: 0 };
  let tapInfo = null; // {id,x,y,t,moved}

  const KEYMAP = {
    KeyW: "up", ArrowUp: "up",
    KeyS: "down", ArrowDown: "down",
    KeyA: "left", ArrowLeft: "left",
    KeyD: "right", ArrowRight: "right",
  };

  function onKeyDown(e) {
    if (isBlocked()) return;
    const dir = KEYMAP[e.code];
    if (dir) {
      keys.add(dir);
      e.preventDefault();
    }
  }
  function onKeyUp(e) {
    const dir = KEYMAP[e.code];
    if (dir) keys.delete(dir);
  }
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  // ウィンドウが非アクティブになったら押しっぱなしを解除
  window.addEventListener("blur", () => keys.clear());

  // ---- ポインタ（タップ判定 & タッチジョイスティック） ----
  const JOY_R = 52; // ノブの可動半径(px)

  function showJoy(x, y) {
    joy.cx = x;
    joy.cy = y;
    joyRoot.hidden = false;
    joyBase.style.left = `${x}px`;
    joyBase.style.top = `${y}px`;
    moveKnob(0, 0);
  }
  function moveKnob(dx, dy) {
    joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  }
  function hideJoy() {
    joyRoot.hidden = true;
    joy.active = false;
    joy.id = null;
    joy.x = 0;
    joy.y = 0;
  }

  function onPointerDown(e) {
    if (isBlocked()) return;
    if (e.pointerType === "touch" && !joy.active) {
      // タッチはまずジョイスティック候補として掴む（動かさなければタップ）
      joy.active = true;
      joy.id = e.pointerId;
      showJoy(e.clientX, e.clientY);
    }
    tapInfo = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* 合成イベントや古い環境では失敗してもよい */
    }
  }

  function onPointerMove(e) {
    if (tapInfo && e.pointerId === tapInfo.id) {
      if (Math.hypot(e.clientX - tapInfo.x, e.clientY - tapInfo.y) > 10) tapInfo.moved = true;
    }
    if (joy.active && e.pointerId === joy.id) {
      let dx = e.clientX - joy.cx;
      let dy = e.clientY - joy.cy;
      const len = Math.hypot(dx, dy);
      if (len > JOY_R) {
        dx = (dx / len) * JOY_R;
        dy = (dy / len) * JOY_R;
      }
      moveKnob(dx, dy);
      joy.x = dx / JOY_R;
      joy.y = dy / JOY_R;
    }
  }

  function onPointerUp(e) {
    if (joy.active && e.pointerId === joy.id) hideJoy();
    if (tapInfo && e.pointerId === tapInfo.id) {
      const dt = performance.now() - tapInfo.t;
      if (!tapInfo.moved && dt < 400 && !isBlocked()) {
        onTap(tapInfo.x, tapInfo.y);
      }
      tapInfo = null;
    }
  }

  // pointercancel（OSがジェスチャを奪った等）はタップ扱いにせず、状態だけ捨てる
  function onPointerCancel(e) {
    if (joy.active && e.pointerId === joy.id) hideJoy();
    if (tapInfo && e.pointerId === tapInfo.id) tapInfo = null;
  }

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerCancel);

  // 移動ベクトル（-1〜1）。上=-z / 右=+x
  function getMove() {
    let x = 0;
    let z = 0;
    if (keys.has("up")) z -= 1;
    if (keys.has("down")) z += 1;
    if (keys.has("left")) x -= 1;
    if (keys.has("right")) x += 1;
    x += joy.x;
    z += joy.y;
    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    return { x, z };
  }

  return { getMove, hideJoy };
}
