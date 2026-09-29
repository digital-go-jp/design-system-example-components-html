[Normal](./mega-menu.stories.ts?controls#Normal)

## ソースコード

<details>
<summary>HTML</summary>

[normal.html](./normal.html#.horizontal-menu-container,style)

</details>

<details>
<summary>mega-menu.css</summary>

[mega-menu.css](./mega-menu.css)

</details>

<details>
<summary>mega-menu.js</summary>

[mega-menu.js](./mega-menu.js)

</details>

### 依存ファイル

<details>
<summary>horizontal-menu.css</summary>

[horizontal-menu.css](../horizontal-menu/horizontal-menu.css)

</details>

<details>
<summary>link.css</summary>

[link.css](../link/link.css)

</details>

<details>
<summary>menu-list.css</summary>

[menu-list.css](../menu-list/menu-list.css)

</details>

## 仕様

- Popover APIによる非モーダルなパネルです。開いている間も、他の水平メニュー項目やページ内の要素を操作できます。
- 水平メニューと組み合わせて表示します。
- 起点のボタンを押すと開閉します。並列の別のメガメニューを開くと、現在のメガメニューが閉じます。
- Escapeキー、パネル外のクリックで閉じます。閉じるボタンを追加することもできます。
- フォーカスやポインターが水平メニュー・メガメニューの外へ移動しても自動的には閉じません。
- 画面の左右端には1rem以上の余白を確保し、画面幅を超える場合はパネルの幅と位置を調整します。
- 展開時、ウィンドウのリサイズ時、スクロール時に表示位置と幅を更新します。高さは画面下端までの空き領域に制限し、内容が収まらない場合はパネル内をスクロールできます。

## 使い方

### インストール

- `mega-menu.css`
- `mega-menu.js`
- `horizontal-menu.css`（水平メニューに使用）
- `link.css`（2階層目へのリンクに使用）
- `menu-list.css`（メニュー項目に使用）

`mega-menu.js`はES Moduleとして読み込みます。

```html
<script type="module" src="path/to/mega-menu.js"></script>
```

Popover APIに未対応のブラウザでも動作させるため、`mega-menu.js`より前にポリフィルを読み込んでください。導入方法は[Popover APIポリフィルを使用する](#popover-apiポリフィルを使用する)を参照してください。

### マークアップ

水平メニューの`<ul class="dads-horizontal-menu">`に`data-js-mega-menu-navigation`を付けてください。メガメニューは`closest()`でこの祖先要素を取得し、先頭項目の左端・領域の幅・下端を配置の基準にします。

展開ボタンの`popovertarget`には、対応するメガメニューの一意な`id`を指定してください。各`<li>`内で展開ボタンの直後にメガメニューを配置してください。

メガメニューの内容は自由に構成できます。既定の形としてタイトルブロック、メニューブロック、バナーブロックを用意していますが、いずれも使用は必須ではありません。

ただし、タイトルブロックを使用しない場合も、メガメニュー内には見出しと2階層目へのリンクを必ず含めてください。見出しの文言は対応する水平メニューの項目名に合わせます。

### メガメニューを開く

#### ボタンで開閉する

`popovertarget`を指定したボタンで開閉できます。

```html
<nav aria-label="メインメニュー">
  <ul class="dads-horizontal-menu" data-js-mega-menu-navigation>
    <li class="dads-horizontal-menu__item">
      <button class="dads-horizontal-menu__item-inner" type="button" popovertarget="mega-menu">政策</button>
      <dads-mega-menu id="mega-menu" class="dads-mega-menu" popover="auto">
        <div class="dads-mega-menu__title">
          <h2 class="dads-mega-menu__heading">政策</h2>
          <p class="dads-mega-menu__parent-link"><a class="dads-link" href="#">2階層目へのリンク</a></p>
        </div>
        <div class="dads-mega-menu__menu">...</div>
        <div class="dads-mega-menu__menu">...</div>
      </dads-mega-menu>
    </li>
  </ul>
</nav>
```

#### JavaScriptで制御する

Popover APIの`showPopover()`や`hidePopover()`メソッドを呼び出して開閉を制御することもできます。

```javascript
// <dads-mega-menu>要素を取得
const megaMenu = document.querySelector("#mega-menu");

// メガメニューを開く
megaMenu.showPopover();

// メガメニューを閉じる
megaMenu.hidePopover();
```

### タイトルブロック

メガメニューの見出しと2階層目へのリンクを配置するためのブロックです。必要に応じて説明文も配置できます。

### バナーブロック

メニュー項目は通常、メニューリストコンポーネントを使用して構成しますが、メニュー項目の代わりにバナーブロックを配置することもできます。

Story: [バナーブロック付き](./?path=/story/components-メガメニュー--with-banners)

[with-banners.html](./with-banners.html#.dads-horizontal-menu__item:first-child>dads-mega-menu)

### 閉じるボタンを追加する

閉じるボタンには`popovertargetaction="hide"`と、対応するメガメニューの`id`を指定した`popovertarget`を設定します。コンポーネントCSSにはスタイルが含まれないので、必要に応じてスタイルを追加してください。

下記ストーリーは第2階層情報を上段に全幅で配置し、閉じるアイコンを使用した作例です。

Story: [閉じるボタン付き](./?path=/story/components-メガメニュー--with-close-button)

[with-close-button.html](./with-close-button.html#.dads-horizontal-menu__item:first-child>dads-mega-menu,style)

### Popover APIポリフィルを使用する

本コードスニペットではメガメニューの開閉にPopover APIを使用しています。未対応ブラウザ向けには、[Popover Attribute Polyfill](https://github.com/oddbird/popover-polyfill)を使用できます。

将来的に、未対応ブラウザを使用するユーザーが十分に少なくなったと判断できたタイミングで、ポリフィルの読み込みを削除して構いません。

以下に代表的なポリフィルの使用方法を記載します。

#### 1. パッケージをダウンロードし使用する

以下のコマンドでライブラリをダウンロードし、静的配信されるディレクトリに配置します。

```
curl -LO https://unpkg.com/@oddbird/popover-polyfill@0.7.2/dist/popover.iife.min.js
```

`<script>`タグでライブラリを読み込みます。

```html
<script src="path/to/popover.iife.min.js"></script>
<script type="module" src="path/to/mega-menu.js"></script>
```

#### 2. npmパッケージを使用する

以下のコマンドでライブラリをインストールします。

```sh
npm install @oddbird/popover-polyfill
```

エントリーポイントのJavaScriptから読み込みます。

```js
import "@oddbird/popover-polyfill";
import "./mega-menu.js";
```

## 参考情報

- [Popover API - MDN Web Docs](https://developer.mozilla.org/ja/docs/Web/API/Popover_API)
- [Popover Attribute Polyfill](https://github.com/oddbird/popover-polyfill)
