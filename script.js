// 小物收纳局：一个纯 HTML/CSS/JS 的三消收纳小游戏原型。
// 代码故意保持直白，方便初学者顺着“生成 -> 点击 -> 收纳 -> 消除 -> 判定胜负”的流程阅读。

const ITEM_TYPES = [
  { id: "berry", emoji: "🍓", color: "#ff9aa2" },
  { id: "star", emoji: "⭐", color: "#ffd166" },
  { id: "leaf", emoji: "🍀", color: "#95d5b2" },
  { id: "cake", emoji: "🧁", color: "#cdb4db" },
  { id: "shell", emoji: "🐚", color: "#90dbf4" },
  { id: "gem", emoji: "💎", color: "#a0c4ff" }
];

const ITEM_COUNT = 60;
const TRAY_SIZE = 7;
const ITEM_SIZE = 58;
const MAX_LAYER = 8;

const board = document.querySelector("#board");
const tray = document.querySelector("#tray");
const scoreText = document.querySelector("#scoreText");
const levelText = document.querySelector("#levelText");
const popup = document.querySelector("#popup");
const popupTitle = document.querySelector("#popupTitle");
const popupMessage = document.querySelector("#popupMessage");
const restartButton = document.querySelector("#restartButton");
const popupRestartButton = document.querySelector("#popupRestartButton");
const undoButton = document.querySelector("#undoButton");
const shuffleButton = document.querySelector("#shuffleButton");

let items = [];
let trayItems = [];
let moveHistory = [];
let score = 0;
let level = 1;
let gameOver = false;
let isBusy = false;

// 所有按钮只绑定一次。后面通过 isBusy / gameOver 控制能不能操作。
restartButton.addEventListener("click", restartGame);
popupRestartButton.addEventListener("click", restartGame);
undoButton.addEventListener("click", undoLastMove);
shuffleButton.addEventListener("click", shuffleBoardItems);

createTraySlots();
restartGame();

function restartGame() {
  items = [];
  trayItems = [];
  moveHistory = [];
  score = 0;
  gameOver = false;
  isBusy = false;

  popup.classList.add("hidden");
  board.innerHTML = "";
  updateHud();
  updateToolButtons();
  clearTraySlots();
  generateItems();
  renderItems();
  updateBlockedStates();
  updateToolButtons();
}

function createTraySlots() {
  tray.innerHTML = "";

  for (let i = 0; i < TRAY_SIZE; i++) {
    const slot = document.createElement("div");
    slot.className = "slot";
    tray.appendChild(slot);
  }
}

function clearTraySlots() {
  document.querySelectorAll(".slot").forEach((slot) => {
    slot.innerHTML = "";
  });
}

function generateItems() {
  const boardRect = board.getBoundingClientRect();
  const width = Math.max(boardRect.width, 320);
  const height = Math.max(boardRect.height, 360);
  const types = buildMatchedTypeList();

  for (let i = 0; i < types.length; i++) {
    const type = types[i];
    const x = randomNumber(44, width - 44);
    const y = randomNumber(44, height - 44);
    const layer = randomInt(0, MAX_LAYER);

    items.push({
      uid: `item-${i}-${Date.now()}`,
      typeId: type.id,
      emoji: type.emoji,
      color: type.color,
      x,
      y,
      layer,
      tilt: randomNumber(-17, 17),
      blocked: false,
      element: null
    });
  }
}

function buildMatchedTypeList() {
  const result = [];
  const tripleCount = Math.floor(ITEM_COUNT / 3);

  // 每次放 3 个相同类型，保证总数能被完全消除。
  for (let i = 0; i < tripleCount; i++) {
    const type = ITEM_TYPES[randomInt(0, ITEM_TYPES.length - 1)];
    result.push(type, type, type);
  }

  return shuffleArray(result);
}

function renderItems() {
  items.forEach((item) => {
    board.appendChild(createBoardItemElement(item));
  });
}

function createBoardItemElement(item) {
  const element = document.createElement("button");
  element.className = "item";
  element.type = "button";
  element.dataset.uid = item.uid;
  element.style.left = `${item.x}px`;
  element.style.top = `${item.y}px`;
  element.style.zIndex = item.layer;
  element.style.setProperty("--item-color", item.color);
  element.style.setProperty("--tilt", `${item.tilt}deg`);
  element.innerHTML = `<span class="emoji">${item.emoji}</span>`;

  element.addEventListener("click", () => collectItem(item.uid));

  item.element = element;
  return element;
}

async function collectItem(uid) {
  if (gameOver || isBusy) return;

  const item = items.find((candidate) => candidate.uid === uid);

  if (!item || item.blocked) return;

  isBusy = true;
  updateToolButtons();

  // 先创建一个飞行动画用的临时元素，真正的棋盘元素会淡出。
  const targetSlot = document.querySelectorAll(".slot")[trayItems.length];
  const flyingItem = createFlyingItem(item, item.element.getBoundingClientRect());

  item.element.classList.add("collecting");
  trayItems.push(item);
  moveHistory.push(item.uid);
  items = items.filter((candidate) => candidate.uid !== uid);
  updateBlockedStates();

  await flyToElement(flyingItem, targetSlot, 0.86);
  item.element.remove();
  flyingItem.remove();
  renderTray();

  // 如果刚好凑齐 3 个相同物品，会先播放消除动画再移除数据。
  await checkMatches();
  updateBlockedStates();
  checkGameState();
  isBusy = false;
  updateToolButtons();
}

function renderTray() {
  const slots = document.querySelectorAll(".slot");
  clearTraySlots();

  trayItems.forEach((item, index) => {
    const trayItem = document.createElement("div");
    trayItem.className = "item";
    trayItem.dataset.uid = item.uid;
    trayItem.style.setProperty("--item-color", item.color);
    trayItem.style.setProperty("--tilt", "0deg");
    trayItem.innerHTML = `<span class="emoji">${item.emoji}</span>`;
    slots[index].appendChild(trayItem);
  });
}

async function checkMatches() {
  const groups = new Map();

  trayItems.forEach((item) => {
    if (!groups.has(item.typeId)) {
      groups.set(item.typeId, []);
    }

    groups.get(item.typeId).push(item);
  });

  for (const matchedItems of groups.values()) {
    if (matchedItems.length >= 3) {
      await removeThreeItems(matchedItems);
      score += 100;
      updateHud();
      return true;
    }
  }

  return false;
}

async function removeThreeItems(matchedItems) {
  const removeIds = matchedItems.slice(0, 3).map((item) => item.uid);
  const matchingElements = removeIds
    .map((uid) => document.querySelector(`.slot .item[data-uid="${uid}"]`))
    .filter(Boolean);

  matchingElements.forEach((element) => element.classList.add("matching"));
  await wait(320);

  trayItems = trayItems.filter((item) => !removeIds.includes(item.uid));
  moveHistory = moveHistory.filter((uid) => !removeIds.includes(uid));
  renderTray();
}

async function undoLastMove() {
  if (gameOver || isBusy) return;

  // moveHistory 会保留点击顺序；已被三消删掉的记录会被跳过。
  const item = findLastUndoableItem();

  if (!item) {
    pulseButton(undoButton);
    return;
  }

  isBusy = true;
  updateToolButtons();

  const trayElement = document.querySelector(`.slot .item[data-uid="${item.uid}"]`);
  const startRect = trayElement.getBoundingClientRect();
  const flyingItem = createFlyingItem(item, startRect);

  trayElement.classList.add("returning");
  await wait(120);

  trayItems = trayItems.filter((candidate) => candidate.uid !== item.uid);
  renderTray();

  items.push(item);
  board.appendChild(createBoardItemElement(item));
  item.element.style.opacity = "0";
  updateBlockedStates();

  await flyToBoardItem(flyingItem, item);
  flyingItem.remove();
  item.element.style.opacity = "";
  updateBlockedStates();

  isBusy = false;
  updateToolButtons();
}

function findLastUndoableItem() {
  while (moveHistory.length > 0) {
    const uid = moveHistory.pop();
    const item = trayItems.find((candidate) => candidate.uid === uid);

    if (item) {
      return item;
    }
  }

  return null;
}

function shuffleBoardItems() {
  if (gameOver || isBusy) return;

  if (items.length <= 1) {
    pulseButton(shuffleButton);
    return;
  }

  const boardRect = board.getBoundingClientRect();
  const width = Math.max(boardRect.width, 320);
  const height = Math.max(boardRect.height, 360);

  // 洗牌会重新随机位置、层级和角度，所以遮挡关系也会变化。
  const positions = items.map(() => ({
    x: randomNumber(44, width - 44),
    y: randomNumber(44, height - 44),
    layer: randomInt(0, MAX_LAYER),
    tilt: randomNumber(-17, 17)
  }));

  shuffleArray(positions).forEach((position, index) => {
    const item = items[index];
    item.x = position.x;
    item.y = position.y;
    item.layer = position.layer;
    item.tilt = position.tilt;

    item.element.style.left = `${item.x}px`;
    item.element.style.top = `${item.y}px`;
    item.element.style.zIndex = item.layer;
    item.element.style.setProperty("--tilt", `${item.tilt}deg`);
    item.element.classList.add("shuffle-flash");
  });

  updateBlockedStates();

  setTimeout(() => {
    items.forEach((item) => item.element.classList.remove("shuffle-flash"));
  }, 370);

  pulseButton(shuffleButton);
}

function updateBlockedStates() {
  items.forEach((item) => {
    // 遮挡规则：只要有更高 layer 的物品与它的矩形区域重叠，它就不能点击。
    item.blocked = items.some((other) => {
      if (other.uid === item.uid) return false;
      if (other.layer <= item.layer) return false;
      return isOverlapping(item, other);
    });

    if (item.element) {
      item.element.classList.toggle("blocked", item.blocked);
      item.element.disabled = item.blocked;
    }
  });
}

function isOverlapping(a, b) {
  const aLeft = a.x - ITEM_SIZE / 2;
  const aRight = a.x + ITEM_SIZE / 2;
  const aTop = a.y - ITEM_SIZE / 2;
  const aBottom = a.y + ITEM_SIZE / 2;

  const bLeft = b.x - ITEM_SIZE / 2;
  const bRight = b.x + ITEM_SIZE / 2;
  const bTop = b.y - ITEM_SIZE / 2;
  const bBottom = b.y + ITEM_SIZE / 2;

  return aLeft < bRight && aRight > bLeft && aTop < bBottom && aBottom > bTop;
}

function checkGameState() {
  if (items.length === 0 && trayItems.length === 0) {
    showPopup("收纳完成", "太漂亮了，所有小物件都被你整理好了。");
    return;
  }

  if (trayItems.length >= TRAY_SIZE && !hasAnyMatchInTray()) {
    showPopup("收纳栏满了", "7 个格子都占满了，而且没有 3 个相同物品可以消除。");
  }
}

function hasAnyMatchInTray() {
  const counts = new Map();

  trayItems.forEach((item) => {
    counts.set(item.typeId, (counts.get(item.typeId) || 0) + 1);
  });

  return [...counts.values()].some((count) => count >= 3);
}

function showPopup(title, message) {
  gameOver = true;
  updateToolButtons();
  popupTitle.textContent = title;
  popupMessage.textContent = message;
  popup.classList.remove("hidden");
}

function updateHud() {
  scoreText.textContent = score;
  levelText.textContent = level;
}

function updateToolButtons() {
  undoButton.disabled = gameOver || isBusy || moveHistory.length === 0;
  shuffleButton.disabled = gameOver || isBusy || items.length <= 1;
  restartButton.disabled = isBusy;
}

function createFlyingItem(item, rect) {
  const element = document.createElement("div");
  element.className = "flying-item";
  element.style.left = `${rect.left}px`;
  element.style.top = `${rect.top}px`;
  element.style.setProperty("--item-color", item.color);
  element.innerHTML = `<span class="emoji">${item.emoji}</span>`;
  document.body.appendChild(element);
  return element;
}

function flyToElement(flyingItem, targetElement, scale) {
  const targetRect = targetElement.getBoundingClientRect();
  const x = targetRect.left + (targetRect.width - ITEM_SIZE) / 2;
  const y = targetRect.top + (targetRect.height - ITEM_SIZE) / 2;

  return animateFlyingItem(flyingItem, x, y, scale);
}

function flyToBoardItem(flyingItem, item) {
  const boardRect = board.getBoundingClientRect();
  const x = boardRect.left + item.x - ITEM_SIZE / 2;
  const y = boardRect.top + item.y - ITEM_SIZE / 2;

  return animateFlyingItem(flyingItem, x, y, 1);
}

function animateFlyingItem(flyingItem, left, top, scale) {
  requestAnimationFrame(() => {
    flyingItem.style.left = `${left}px`;
    flyingItem.style.top = `${top}px`;
    flyingItem.style.transform = `scale(${scale})`;
  });

  return wait(380);
}

function pulseButton(button) {
  button.classList.remove("pulse");
  requestAnimationFrame(() => {
    button.classList.add("pulse");
  });
}

function wait(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function randomNumber(min, max) {
  return Math.random() * (max - min) + min;
}

function randomInt(min, max) {
  return Math.floor(randomNumber(min, max + 1));
}

function shuffleArray(array) {
  const result = [...array];

  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(0, i);
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }

  return result;
}
