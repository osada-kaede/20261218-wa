// 【4】HTML要素の取得
const input = document.querySelector("#pokemon-name");
const button = document.querySelector("#search-button");
const pokemon = document.querySelector("#pokemon");

// 【5】クリックイベントの設定
button.addEventListener("click", async () => {

  // 【6】入力されたポケモン名の取得
  const name = input.value.trim().toLowerCase();

  // 【7】入力内容の確認
  if (!name) return;

  try {
    // 【8】APIへのリクエスト
    const response = await fetch(
      `https://pokeapi.co/api/v2/pokemon/${name}/`
    );

    // 【9】HTTPレスポンスの確認
    if (!response.ok) {
      throw new Error("ポケモンが見つかりません");
    }

    // 【10】JSONデータの解析
    const data = await response.json();

    // 【11】取得した情報をHTMLに表示
    pokemon.innerHTML = `
      <h2>${data.name}</h2>
      <img src="${data.sprites.front_default}">
      <p>図鑑番号：${data.id}</p>
      <p>身長：${data.height / 10} m</p>
      <p>体重：${data.weight / 10} kg</p>
    `;

  } catch (error) {
    // 【12】エラーメッセージの表示
    pokemon.textContent = error.message;
  }
});