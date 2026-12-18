const MAX_ID = 1025;
const STORAGE_KEY = "poke_gacha_save_v1";

// レアリティごとの売却ポイント
const SELL_POINTS = { N: 10, R: 30, SR: 100, SSR: 300 };

// 保存データの読み込み・初期化
let saveData = loadData();

function loadData() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch {
      // 壊れていた場合は初期化
    }
  }
  return { points: 0, owned: {} };
}

function persistData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
  updateHeader();
}

// HTML要素
const pointsDisplay = document.querySelector("#points-display");
const dexCount = document.querySelector("#dex-count");
const statusMessage = document.querySelector("#status-message");
const resultSection = document.querySelector("#result-section");
const resultList = document.querySelector("#result-list");
const boxList = document.querySelector("#box-list");
const sortSelect = document.querySelector("#sort-select");

const pull1Btn = document.querySelector("#pull-1-btn");
const pull6Btn = document.querySelector("#pull-6-btn");
const pullSrBtn = document.querySelector("#pull-sr-btn");
const pullTargetBtn = document.querySelector("#pull-target-btn");
const targetIdInput = document.querySelector("#target-id-input");

function updateHeader() {
  pointsDisplay.textContent = saveData.points;
  dexCount.textContent = Object.keys(saveData.owned).length;
}

// 鳴き声を再生
function playCry(url) {
  if (!url) return;
  const audio = new Audio(url);
  audio.volume = 0.4;
  audio.play().catch(() => {});
}

// 1匹のデータを取得して整形
async function fetchPokemon(id, forceShiny = null) {
  const [detailRes, speciesRes] = await Promise.all([
    fetch(`https://pokeapi.co/api/v2/pokemon/${id}`),
    fetch(`https://pokeapi.co/api/v2/pokemon-species/${id}`)
  ]);
  if (!detailRes.ok || !speciesRes.ok) {
    throw new Error("ポケモンデータの取得に失敗しました");
  }
  const detail = await detailRes.json();
  const species = await speciesRes.json();

  const name =
    species.names.find((n) => n.language.name === "ja")?.name ||
    species.names.find((n) => n.language.name === "ja-Hrkt")?.name ||
    detail.name;

  const baseTotal = detail.stats.reduce((sum, s) => sum + s.base_stat, 0);

  // レアリティ自動判定
  let rarity = "N";
  if (species.is_legendary || species.is_mythical) {
    rarity = "SSR";
  } else if (baseTotal >= 550) {
    rarity = "SR";
  } else if (baseTotal >= 400) {
    rarity = "R";
  }

  // 5%の確率で色違い
  const isShiny =
    forceShiny !== null ? forceShiny : Math.random() < 0.05;

  const sprite =
    (isShiny ? detail.sprites.front_shiny : detail.sprites.front_default) ||
    detail.sprites.front_default;

  return {
    id: detail.id,
    name,
    rarity,
    baseTotal,
    isShiny,
    sprite,
    normalSprite: detail.sprites.front_default,
    shinySprite: detail.sprites.front_shiny || detail.sprites.front_default,
    cry: detail.cries?.latest || ""
  };
}

// レベル込みの戦闘力(CP)計算
function calcCP(baseTotal, level) {
  return Math.round(baseTotal * (1 + (level - 1) * 0.05));
}

// 売却ポイント計算（色違いは3倍）
function getSellValue(rarity, isShiny) {
  return SELL_POINTS[rarity] * (isShiny ? 3 : 1);
}

// ボタンの有効/無効切り替え
function setButtonsDisabled(disabled) {
  pull1Btn.disabled = disabled;
  pull6Btn.disabled = disabled;
  pullSrBtn.disabled = disabled;
  pullTargetBtn.disabled = disabled;
}

// ガチャ実行
async function runGacha(count, options = {}) {
  setButtonsDisabled(true);
  statusMessage.textContent = "ガチャを引いています...";
  resultSection.classList.remove("hidden");
  resultList.innerHTML = "";

  try {
    const results = [];

    for (let i = 0; i < count; i++) {
      let poke;
      if (options.targetId) {
        poke = await fetchPokemon(options.targetId);
      } else if (options.minRarity === "SR") {
        // SR以上が出るまで引き直す
        let tries = 0;
        do {
          const randId = Math.floor(Math.random() * MAX_ID) + 1;
          poke = await fetchPokemon(randId);
          tries++;
        } while (poke.rarity !== "SR" && poke.rarity !== "SSR" && tries < 25);
      } else {
        const randId = Math.floor(Math.random() * MAX_ID) + 1;
        poke = await fetchPokemon(randId);
      }
      results.push(poke);
    }

    // 結果カードを描画
    results.forEach((poke) => {
      const isDuplicate = Boolean(saveData.owned[poke.id]);
      const card = document.createElement("div");
      card.className = `card rarity-${poke.rarity}`;

      const sellVal = getSellValue(poke.rarity, poke.isShiny);

      if (!isDuplicate) {
        // 新規獲得
        saveData.owned[poke.id] = {
          id: poke.id,
          name: poke.name,
          rarity: poke.rarity,
          baseTotal: poke.baseTotal,
          normalSprite: poke.normalSprite,
          shinySprite: poke.shinySprite,
          cry: poke.cry,
          level: 1,
          candy: 0,
          hasShiny: poke.isShiny
        };
        persistData();

        card.innerHTML = `
          <span class="rarity-badge">${poke.rarity}</span>
          ${poke.isShiny ? '<span class="shiny-badge">✨</span>' : ""}
          <img src="${poke.sprite}" alt="${poke.name}">
          <p class="name">${poke.name}</p>
          <p>NEW! 図鑑登録</p>
        `;
      } else {
        // かぶり：色違いフラグだけ先に更新
        if (poke.isShiny) saveData.owned[poke.id].hasShiny = true;
        persistData();

        card.innerHTML = `
          <span class="rarity-badge">${poke.rarity}</span>
          ${poke.isShiny ? '<span class="shiny-badge">✨</span>' : ""}
          <img src="${poke.sprite}" alt="${poke.name}">
          <p class="name">${poke.name}</p>
          <p>かぶり！どうする？</p>
          <div class="card-actions">
            <button class="candy-btn">あめ+1 にする</button>
            <button class="sell-btn">売る (+${sellVal}pt)</button>
          </div>
        `;

        const actionDiv = card.querySelector(".card-actions");
        card.querySelector(".candy-btn").addEventListener("click", () => {
          saveData.owned[poke.id].candy += 1;
          persistData();
          actionDiv.innerHTML = "<p>🍬 あめ+1 獲得！</p>";
          renderBox();
        });
        card.querySelector(".sell-btn").addEventListener("click", () => {
          saveData.points += sellVal;
          persistData();
          actionDiv.innerHTML = `<p>💰 +${sellVal}pt 獲得！</p>`;
        });
      }

      // 画像クリックで鳴き声
      card.querySelector("img").addEventListener("click", () => playCry(poke.cry));
      resultList.appendChild(card);
    });

    // 1匹目の鳴き声を再生（演出）
    if (results[0]?.cry) playCry(results[0].cry);

    statusMessage.textContent = `${results.length}匹ゲットしました！（画像クリックで鳴き声）`;
    renderBox();
  } catch (error) {
    statusMessage.textContent = `エラー: ${error.message}`;
  } finally {
    setButtonsDisabled(false);
  }
}

// ボックス描画
function renderBox() {
  boxList.innerHTML = "";
  const list = Object.values(saveData.owned);

  const sortType = sortSelect.value;
  list.sort((a, b) => {
    if (sortType === "level") return b.level - a.level;
    if (sortType === "cp") {
      return calcCP(b.baseTotal, b.level) - calcCP(a.baseTotal, a.level);
    }
    return a.id - b.id;
  });

  if (list.length === 0) {
    boxList.innerHTML = "<p>まだポケモンがいません。ガチャを引いてみよう！</p>";
    return;
  }

  list.forEach((p) => {
    const card = document.createElement("div");
    card.className = `card rarity-${p.rarity}`;
    const sprite = p.hasShiny ? p.shinySprite : p.normalSprite;
    const cp = calcCP(p.baseTotal, p.level);
    const sellVal = SELL_POINTS[p.rarity];

    card.innerHTML = `
      <span class="rarity-badge">${p.rarity}</span>
      ${p.hasShiny ? '<span class="shiny-badge">✨</span>' : ""}
      <img src="${sprite}" alt="${p.name}">
      <p class="name">${p.name}</p>
      <p>Lv.${p.level} / CP: ${cp}</p>
      <p>🍬 専用あめ: ${p.candy}</p>
      <div class="card-actions row">
        <button class="candy-btn" ${p.candy < 1 ? "disabled" : ""}>LvUP</button>
        <button class="sell-btn" ${p.candy < 1 ? "disabled" : ""}>売る(${sellVal})</button>
      </div>
    `;

    card.querySelector("img").addEventListener("click", () => playCry(p.cry));

    // あめ1個消費でレベルアップ
    card.querySelector(".candy-btn").addEventListener("click", () => {
      if (p.candy >= 1) {
        p.candy -= 1;
        p.level += 1;
        persistData();
        renderBox();
      }
    });

    // ボックスからもあめを売却可能
    card.querySelector(".sell-btn").addEventListener("click", () => {
      if (p.candy >= 1) {
        p.candy -= 1;
        saveData.points += sellVal;
        persistData();
        renderBox();
      }
    });

    boxList.appendChild(card);
  });
}

// イベント登録
pull1Btn.addEventListener("click", () => runGacha(1));
pull6Btn.addEventListener("click", () => runGacha(6));

pullSrBtn.addEventListener("click", () => {
  if (saveData.points < 200) {
    statusMessage.textContent = "ポイントが足りません（200pt必要）";
    return;
  }
  saveData.points -= 200;
  persistData();
  runGacha(1, { minRarity: "SR" });
});

pullTargetBtn.addEventListener("click", () => {
  const id = Number(targetIdInput.value);
  if (!id || id < 1 || id > MAX_ID) {
    statusMessage.textContent = `1〜${MAX_ID}の図鑑番号を入力してください`;
    return;
  }
  if (saveData.points < 500) {
    statusMessage.textContent = "ポイントが足りません（500pt必要）";
    return;
  }
  saveData.points -= 500;
  persistData();
  runGacha(1, { targetId: id });
});

sortSelect.addEventListener("change", renderBox);

// 初期表示
updateHeader();
renderBox();