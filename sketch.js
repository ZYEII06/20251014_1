let circles = []; // 儲存圓的資料 (氣球)
let moveScale = 0.45; // 全域移動速度縮放
let explosions = []; // 存放正在發生的爆破效果

// 背景顏色
let bgColor = [255, 204, 213];
let macaronColors = [
  [255, 173, 173], // FFADAD (目標得分顏色)
  [255, 214, 165], // FFD6A5
  [253, 255, 182], // FDFFB6
  [202, 255, 191], // CAFFBF
  [155, 246, 255], // 9BF6FF
  [160, 196, 255], // A0C4FF
  [189, 178, 255], // BDB2FF
  [255, 198, 255], // FFC6FF
  [255, 255, 252] // FFFFFC
];

// --- 聲音與遊戲狀態變數 ---
let popSound;
let isStarted = false; // 追蹤程式是否已啟動（點擊過畫面）
let score = 0;
let gameTime = 30; // 遊戲總時長 (秒)
let timeLeft;      // 剩餘時間
let gameIsOver = false;
let targetColorIndex = 0; // 目標得分顏色索引 (macaronColors[0])
const CORRECT_POINTS = 10;
const WRONG_POINTS = -5;


// --- 1. 預先載入音效 ---
function preload() {
  popSound = loadSound('pop.mp3'); 
}


// --- 2. 設定 (只執行一次) ---
function setup() { 
  createCanvas(windowWidth, windowHeight); 
  background('#ffccd5'); 
  noStroke();

  timeLeft = gameTime; // 初始化剩餘時間

  // 產生 100 個氣球圓
  for (let i = 0; i < 100; i++) {
    spawnNewCircle();
  }
}


// --- 3. 繪圖與動畫 (重複執行) ---
function draw() { 
  // 尚未啟動時，顯示啟動提示畫面
  if (!isStarted) {
    displayStartScreen();
    return;
  }
  
  // 遊戲結束時，顯示結束畫面
  if (gameIsOver) {
    displayGameOver();
    return;
  }

  // 更新倒數計時
  timeLeft -= deltaTime / 1000;
  if (timeLeft <= 0) {
    timeLeft = 0;
    gameIsOver = true;
  }
  
  // 程式已啟動，開始繪製動畫
  background('#ffccd5'); 
  noStroke();

  // --- 更新並畫出所有爆破效果 (僅處理視覺效果)
  for (let i = explosions.length - 1; i >= 0; i--) {
    let e = explosions[i];
    e.age += deltaTime;
    let life = constrain(e.age / e.duration, 0, 1); 

    push();
    translate(e.x, e.y);
    noStroke();
    for (let p of e.particles) {
      let px = cos(p.angle) * p.radius + p.ox;
      let py = sin(p.angle) * p.radius + p.oy;
      let sizeNow = max(0, p.size * (1 - life));
      let alphaNow = p.alpha * (1 - life);
      if (sizeNow > 0.2) {
        fill(p.color[0], p.color[1], p.color[2], alphaNow);
        ellipse(px, py, sizeNow, sizeNow);
      }
    }
    pop();

    if (e.age >= e.duration) {
      explosions.splice(i, 1);
    }
  }

  // --- 畫出所有氣球並讓它們往上移動
  for (let c of circles) {
    // 主體圓
    fill(c.color[0], c.color[1], c.color[2], c.alpha);
    ellipse(c.x, c.y, c.r, c.r);

    // 氣球上的反光方塊
    let R = c.r / 2; 
    let side = R * 0.35;
    let halfDiag = side * Math.SQRT2 / 2;
    let d = R - halfDiag - 2;
    if (d < 0) d = 0;
    let offset = d / Math.SQRT2;
    let squareCenterX = c.x + offset;
    let squareCenterY = c.y - offset;
    let sx = squareCenterX - side / 2;
    let sy = squareCenterY - side / 2;
    let corner = side * 0.25; 
    let whiteAlpha = 180; 
    fill(255, 255, 255, whiteAlpha);
    rect(sx, sy, side, side, corner);

    // 移動與重置位置 (當氣球飄出畫面時，重新在下方生成)
    c.y = c.y - c.speed * moveScale; 
    if (c.y < -c.r / 2) {
      c.y = height + c.r / 2;
      c.x = random(width); // 隨機 X 位置
    }
  }

  // --- 顯示成績、時間和左上角文字 ---
  displayGameInfo();
}


// --- 4. 點擊事件處理 (遊戲核心邏輯) ---
function mousePressed() {
  if (gameIsOver) return; // 遊戲結束不處理點擊

  // 第一次點擊：啟動遊戲
  if (!isStarted) {
    userStartAudio(); 
    isStarted = true;
    return;
  }
  
  // 檢查是否點到氣球
  for (let i = circles.length - 1; i >= 0; i--) {
    let c = circles[i];
    let d = dist(mouseX, mouseY, c.x, c.y);

    if (d < c.r / 2) {
      // 1. 執行計分
      let isTarget = (c.color[0] === macaronColors[targetColorIndex][0] && 
                      c.color[1] === macaronColors[targetColorIndex][1] && 
                      c.color[2] === macaronColors[targetColorIndex][2]);

      let points = isTarget ? CORRECT_POINTS : WRONG_POINTS;
      score += points;

      // 2. 顯示得分浮動文字 (可選：讓得分文字短暫顯示)
      console.log(`獲得 ${points} 分。目前得分: ${score}`);

      // 3. 產生爆破效果和音效
      triggerExplosionAt(c.x, c.y, c.color);
      if (popSound.isLoaded()) {
        popSound.play();
      }

      // 4. 移除被點擊的氣球，並在底部生成一顆新的
      circles.splice(i, 1);
      spawnNewCircle();
      
      return; // 一次點擊只處理一顆氣球
    }
  }
}

// --- 5. 輔助函式 ---

// 產生新的氣球 (用於初始化和被點擊後的重生)
function spawnNewCircle() {
  let r = random(30, 120);
  let speed = map(r, 30, 120, 3, 0.5);
  let colorIdx = floor(random(macaronColors.length));
  circles.push({
    x: random(width),
    y: height + r / 2 + random(0, 100), // 從螢幕外生成
    r: r,
    alpha: random(50, 255),
    speed: speed,
    color: macaronColors[colorIdx]
  });
}

// 產生爆破視覺效果 (在點擊位置)
function triggerExplosionAt(x, y, color) {
  let ex = {
    x: x,
    y: y,
    age: 0,
    duration: 500, // 較快的爆破時間
    maxRadius: random(40, 60), 
    particles: []
  };

  let particleCount = 12;
  let ringRadius = ex.maxRadius * 0.6;
  for (let i = 0; i < particleCount; i++) {
    let angle = (TWO_PI / particleCount) * i + random(-0.1, 0.1);
    ex.particles.push({
      angle: angle,
      radius: ringRadius + random(-4, 4),
      size: random(5, 10),
      alpha: random(180, 255),
      ox: random(-3, 3),
      oy: random(-3, 3),
      color: color // 使用氣球顏色
    });
  }
  explosions.push(ex);
}


// 顯示遊戲資訊：分數、時間、左上角文字
function displayGameInfo() {
  
  // 1. 左上角固定文字 (30670)
  textSize(15);
  fill('#4B0082'); // 靛色
  textAlign(LEFT, TOP);
  text('30670', 10, 10);
  
  // 2. 右上角得分
  textSize(24);
  textAlign(RIGHT, TOP);
  fill(0); // 黑色
  text(`得分: ${score}`, width - 10, 10);
  
  // 3. 中間目標色提示 (閃爍)
  let targetColor = macaronColors[targetColorIndex];
  let flickerAlpha = map(sin(frameCount * 0.1), -1, 1, 150, 255);
  fill(targetColor[0], targetColor[1], targetColor[2], flickerAlpha);
  textSize(24);
  textAlign(CENTER, TOP);
  text('目標色', width / 2, 10);
  
  // 4. 下方倒數時間
  textSize(32);
  fill(255, 0, 0); // 紅色
  textAlign(CENTER, BOTTOM);
  text(`時間: ${ceil(timeLeft)}`, width / 2, height - 10);
}


// 顯示啟動畫面
function displayStartScreen() {
  background('#ffccd5'); 
  fill(0);
  textAlign(CENTER, CENTER);
  
  textSize(40);
  text('氣球點擊遊戲', width / 2, height / 2 - 100);

  textSize(32);
  if (sin(frameCount * 0.1) > 0) {
    text('點擊畫面開始遊戲', width / 2, height / 2);
  }
  
  textSize(18);
  fill(100);
  text(`目標: 點擊閃爍的目標色氣球 (+${CORRECT_POINTS})`, width / 2, height / 2 + 50);
  text(`點錯會扣分 (-${-WRONG_POINTS})`, width / 2, height / 2 + 80);
}


// 顯示遊戲結束畫面
function displayGameOver() {
  // 半透明白幕
  background(255, 255, 255, 200); 
  textAlign(CENTER, CENTER);
  fill(0);
  
  textSize(60);
  text('時間到！', width / 2, height / 2 - 80);
  
  textSize(48);
  text(`最終得分: ${score}`, width / 2, height / 2);

  textSize(24);
  fill(100);
  text('重新整理頁面開始新遊戲', width / 2, height / 2 + 80);
}
