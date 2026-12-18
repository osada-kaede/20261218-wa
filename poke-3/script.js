
/* 【3】HTML要素の取得 */
const pokemonList = document.querySelector("#pokemon-list");
const prevButton = document.querySelector("#prev-button");
const nextButton = document.querySelector("#next-button");

/* 【4】取得範囲の設定 */
let offset = 0;
const limit = 10;

/* 【5】ポケモン一覧を取得する関数 */
async function getPokemonList() {
  try {
    /* 【6】一覧データの取得 */
    const response = await fetch(
      `https://pokeapi.co/api/v2/pokemon/?limit=${limit}&offset=${offset}`
    );

    if (!response.ok) {
      throw new Error("データの取得に失敗しました");
    }

    /* 【7】JSONデータの解析 */
    const data = await response.json();

    /* 【8】一覧表示領域の初期化 */
    pokemonList.innerHTML = "";

    /* 【9】各ポケモンの詳細データを取得 */
    for (const pokemon of data.results) {
      const detailResponse = await fetch(pokemon.url);
      const detailData = await detailResponse.json();

      /* 【10】ポケモンの表示要素を作成 */
      const li = document.createElement("li");

      li.innerHTML = `
        <img src="${detailData.sprites.front_default}">
        <p>${pokemon.name}</p>
        <p>図鑑番号：${detailData.id}</p>
      `;

      /* 【11】一覧表示領域に追加 */
      pokemonList.appendChild(li);
    }

    /* 【12】ページ切り替えボタンの状態を変更 */
    prevButton.disabled = !data.previous;
    nextButton.disabled = !data.next;

  } catch (error) {
    /* 【13】エラー処理 */
    pokemonList.textContent = error.message;
  }
}

/* 【14】前のページへ切り替え */
prevButton.addEventListener("click", () => {
  offset -= limit;
  getPokemonList();
});

/* 【15】次のページへ切り替え */
nextButton.addEventListener("click", () => {
  offset += limit;
  getPokemonList();
});

/* 【16】初回の一覧取得 */
getPokemonList();
