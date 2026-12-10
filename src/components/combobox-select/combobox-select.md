[Playground](./combobox-select.stories.ts?controls#Playground)

## コンポーネントのガイドライン

[コンボボックス（概要）｜デジタル庁デザインシステムβ版](https://design.digital.go.jp/dads/components/combobox/)

## ソースコード

<details>
<summary>HTML</summary>

[playground.html](./playground.html#.dads-combobox-select)

</details>

<details>
<summary>combobox-select.css</summary>

[combobox-select.css](./combobox-select.css)

</details>

<details>
<summary>combobox-select.js</summary>

[combobox-select.js](./combobox-select.js)

</details>

### 依存ファイル

<details>
<summary>select.css</summary>

[select.css](../select/select.css)

</details>

<details>
<summary>input-text.css</summary>

[input-text.css](../input-text/input-text.css)

</details>

<details>
<summary>button.css</summary>

[button.css](../button/button.css)

</details>

<details>
<summary>checkbox.css</summary>

[checkbox.css](../checkbox/checkbox.css)

</details>

## 仕様

### バリエーション

| 属性 | 設定対象 | 値 | 説明 |
| --- | --- | --- | --- |
| `data-size` | `.dads-select__select`, `.dads-combobox-select__trigger`, `.dads-combobox-select__picker`, `.dads-input-text__input` | `sm`, `md`, `lg` | コンボボックスのサイズ |
| `data-picker-align` | `.dads-combobox-select__picker` | `start`（デフォルト）, `end` | ピッカーの水平方向の揃え位置（トリガー左端揃え／右端揃え） |
| `default-sort` | `<dads-combobox-select>` | `none`（デフォルト）, `asc`, `desc` | 初期表示時の並び順（並び替えボタンがある場合のみ有効） |
| `data-sub-label` | `<option>` | 任意の文字列 | 選択肢ラベルの横に表示する補助テキスト（検索対象外） |
| `data-sort-key` | `<option>` | 任意の文字列 | 並び替えの比較キーおよび検索対象となる文字列（例：ふりがな） |

### 機能仕様

- **プログレッシブエンハンスメント**: 初期HTMLにはフォールバック用の `<select>` 要素（`[data-js-select]`）を配置します。JavaScriptが読み込まれるまでは標準のセレクトボックスとして機能し、カスタム要素 `<dads-combobox-select>` の初期化時に `<select>` の選択肢や属性を読み取ってコンボボックスUIを構築します。
- **フォーム連携**: Form-Associated Custom Element（`ElementInternals`）として動作し、`<form>` 送信・`required` による必須検証・フォームリセット・`<fieldset disabled>` による無効化・ブラウザの状態復元に対応します。
- **検索・絞り込み**: 検索欄の入力文字列で、選択肢のラベルおよび `data-sort-key` を大文字・小文字を区別せず部分一致検索し、一致箇所を `<mark>` でハイライト表示します（`data-sub-label` は検索対象外）。日本語IME変換中は確定後に絞り込みを実行します。
- **表示オプション**: 「選択解除」「並び替え（なし／昇順／降順）」「選択済みのみ表示」の各コントロールを任意で配置できます。並び替えは日本語ロケール・数値順（`Intl.Collator("ja", { sensitivity: "base", numeric: true })`）で行われ、`<optgroup>` がある場合はグループ順を保ったまま各グループ内で並び替えます。
- **ピッカーの自動配置**: Popover API（`popover="auto"`）でトップレイヤーに表示します。開くときは、検索欄・操作欄と候補5行分の高さが収まる側を選び、両側に収まる場合は下側、両側とも収まらない場合は空きが大きい側（同じなら下側）に開きます。開いている間は展開方向を維持しながら、スクロールや画面・トリガーのサイズ変更に追従します。
- **ピッカーの高さとスクロール**: 開いた側の空きが足りない場合は、検索欄・操作欄と候補3行分を表示できる高さを確保し、ピッカーを画面内側にずらします。このとき、ピッカーがトリガーに重なることがあります。候補が少ない場合は内容に合わせて縮みます。通常は候補リストだけがスクロールし、画面の高さから上下8pxずつの余白を引いても必要な高さが収まらない場合は、ピッカー全体がスクロールします。

#### キーボード操作

| フォーカス位置 | キー | 動作 |
| --- | --- | --- |
| トリガー | `Enter` / `Space` / `ArrowDown` / `ArrowUp` | ピッカーを開き、検索欄へフォーカスを移動 |
| 検索欄 | `ArrowDown` / `Enter` | 候補リスト（選択中の項目、または先頭の項目）へフォーカスを移動 |
| 候補リスト | `ArrowDown` / `ArrowUp` | 次の項目／前の項目へ移動（先頭項目で `ArrowUp` を押すと検索欄へ戻る） |
| 候補リスト | `Home` / `End` | 先頭／末尾の項目へ移動 |
| 候補リスト | `Enter` / `Space` | フォーカス中の項目を選択（単一選択では選択後にピッカーを閉じる） |
| 候補リスト | 文字キー | 検索欄へフォーカスを移し、入力文字を追加して絞り込み |
| ピッカー内 | `Esc` | ピッカーを閉じてトリガーへフォーカスを戻す |
| ピッカー内 | `Tab` / `Shift+Tab` | トリガー・検索欄・表示オプション・候補リスト間を循環 |

#### イベント

ユーザーの操作で選択状態が変わったときに、`<dads-combobox-select>` から `input`、`change` の順にイベント（`bubbles: true`）を発火します。

```javascript
const combobox = document.querySelector("dads-combobox-select");
combobox.addEventListener("change", () => {
  const formData = new FormData(combobox.closest("form"));
  console.log("選択された値:", formData.getAll(combobox.name));
});
```

#### JavaScript API

`<dads-combobox-select>` 要素は以下のプロパティとメソッドを備えています。

| 名前 | 種別 | 説明 |
| --- | --- | --- |
| `name` | プロパティ（`string`） | フォーム送信時のフィールド名 |
| `required` | プロパティ（`boolean`） | 必須入力の有無 |
| `setOptions(options)` | メソッド | 選択肢を動的に差し替える |

`setOptions()` には、項目オブジェクト（`{ value, label, subLabel?, sortKey?, disabled?, selected? }`）またはグループオブジェクト（`{ group, disabled?, items }`）の配列を渡します。

```javascript
const combobox = document.querySelector("dads-combobox-select");

combobox.setOptions([
  { value: "hokkaido", label: "北海道", sortKey: "ほっかいどう" },
  { value: "tokyo", label: "東京都", sortKey: "とうきょうと", subLabel: "関東", selected: true },
  {
    group: "関西",
    items: [
      { value: "osaka", label: "大阪府", sortKey: "おおさかふ" },
      { value: "kyoto", label: "京都府", sortKey: "きょうとふ", disabled: true },
    ],
  },
]);
```

## 使い方

### インストール

#### 必要なファイル

- **CSS**
  - `combobox-select.css`
  - `select.css`（フォールバック用 `<select>`）
  - `input-text.css`（検索入力欄）
  - `button.css`（選択解除・並び替えボタンを使用する場合）
  - `checkbox.css`（「選択済みのみ表示」を使用する場合）
- **JavaScript**
  - `combobox-select.js`

スクリプトを読み込む際は必ず、`<script type="module">` を使用し ES Module として読み込んでください。

### ラベルの関連付け

コンボボックスは[フォームコントロールラベル](./?path=/docs/components-フォームコントロールラベル--docs)と組み合わせて使用し、`<label>`要素の`for`属性でフォールバック用の`<select>`要素のIDを指定します。初期化時に`id`、`aria-label`、`aria-labelledby`はトリガーボタンに引き継がれます。

[with-form-control-label.html](./with-form-control-label.html#.dads-form-control-label)

### 幅とサイズの設定

コンボボックスの幅は `<dads-combobox-select>` 要素に CSS（`width` など）で指定します。ピッカーの幅はトリガー幅と `280px` の大きい方を基準にし、画面の左右に `8px` ずつの余白を保てるよう、幅と位置を調整します。

サイズを変更する場合は、以下の4要素すべてに同じ `data-size` 値（`sm` / `md` / `lg`）を設定してください。

- `.dads-select__select`
- `.dads-combobox-select__trigger`
- `.dads-combobox-select__picker`
- `.dads-input-text__input`

### 複数選択

フォールバックの `<select>` 要素に `multiple` 属性を付けると複数選択モードになります。各選択肢にチェックボックスが表示され、項目を選択してもピッカーは閉じません。

複数選択モードでは `value=""` の `<option>` はプレースホルダーとして除外されないため、空の選択肢は含めないでください。

[multiple.html](./multiple.html#.dads-combobox-select)

### 選択肢のグループ化

`<select>` 要素内に `<optgroup>` 要素を記述すると、グループ見出しと階層アイコン付きで表示されます。グループ全体を無効にする場合は `<optgroup disabled>` を使用します。

[optgroup.html](./optgroup.html#.dads-combobox-select)

### 補助ラベルと並び替えキー

`<option>` 要素に `data-sub-label` 属性を設定すると、選択肢ラベルの横に補助テキストを表示できます。また、`data-sort-key` 属性にふりがな等を設定すると、漢字の選択肢を五十音順で並び替えたり、ふりがなで検索したりできます。

```html
<option value="hokkaido" data-sort-key="ほっかいどう" data-sub-label="北海道地方">北海道</option>
```

### 表示オプションのカスタマイズ

`.dads-combobox-select__controls` 内のコントロールは任意です。不要な要素は HTML から削除できます。すべて不要な場合は `.dads-combobox-select__controls` ごと削除してください。

- 選択解除ボタン: `[data-js-clear-button]`
- 並び替えボタン: `[data-js-sort-button]`
- 選択済みのみ表示チェックボックス: `.dads-combobox-select__selection-filter`

初期表示時から並び替えた状態にする場合は、`<dads-combobox-select>` に `default-sort="asc"` または `default-sort="desc"` を指定します。

### エラー状態

エラー状態のコンボボックスには、フォールバック用の`<select>`要素に`aria-invalid="true"`を設定します。エラーメッセージを表示する場合は、`aria-describedby`属性を使用してエラーテキスト（`.dads-combobox-select__error-text`）を関連付けてください。これらの属性は初期化時にトリガーボタンへ引き継がれます。初期化後にエラー状態やエラーテキストの関連付けを変更する場合は、トリガーボタンの属性を更新してください。

### 無効状態

コンボボックス全体を無効にする場合は、フォールバックの `<select>` 要素に `disabled` 属性を付けるか、`<fieldset disabled>` で囲みます。個別の選択肢を無効にする場合は `<option disabled>` を使用します。

## カスタマイズ

### エラーメッセージのカスタマイズ

`required`を指定したコンボボックスが未選択の場合のバリデーションメッセージは、`<dads-combobox-select>`要素の`data-error-value-missing`属性でカスタマイズできます。

```html
<dads-combobox-select
  class="dads-combobox-select"
  data-error-value-missing="都道府県を選択してください。"
>
  <!-- 内容は省略 -->
</dads-combobox-select>
```

#### 利用可能なエラーメッセージ属性

| 属性                       | デフォルトメッセージ               | 利用可能な変数 |
| -------------------------- | ---------------------------------- | -------------- |
| `data-error-value-missing` | このフィールドを入力してください。 | なし           |

### ラベルと読み上げメッセージのカスタマイズ

コンポーネントが動的に表示・読み上げするテキストは、`<dads-combobox-select>`要素の`data-label-*`属性や`data-announce-*`属性でカスタマイズできます。

#### 利用可能なラベル・読み上げメッセージ属性

| 属性                                    | デフォルト値                                                                                                       | 利用可能な変数 | 説明                                                     |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | -------------- | -------------------------------------------------------- |
| `data-label-placeholder`                | 単一選択では `<select>` 直下の最初の `<option value="">` のラベル。それ以外やラベルが空の場合は `選択してください` | なし           | 未選択時にトリガーへ表示するテキスト                     |
| `data-label-no-results`                 | `項目がありません`                                                                                                 | なし           | 検索・絞り込みで該当項目がないときのテキスト             |
| `data-label-sort-none`                  | `現在：なし`                                                                                                       | なし           | 並び替えアイコンの代替テキスト（並び替えなし）           |
| `data-label-sort-asc`                   | `現在：昇順`                                                                                                       | なし           | 並び替えアイコンの代替テキスト（昇順）                   |
| `data-label-sort-desc`                  | `現在：降順`                                                                                                       | なし           | 並び替えアイコンの代替テキスト（降順）                   |
| `data-label-search-instruction`         | `Tabキーで{actions}`                                                                                               | `{actions}`    | 検索欄に紐づくスクリーンリーダー向けの操作案内           |
| `data-label-search-instruction-joiner`  | `と`                                                                                                               | なし           | 操作案内で複数の操作名を繋ぐ接続詞                       |
| `data-label-search-instruction-options` | `表示オプション`                                                                                                   | なし           | 操作案内での並び替え・選択済みフィルターの総称           |
| `data-label-selected`                   | `選択中`                                                                                                           | なし           | 単一選択時の選択中状態テキスト（スクリーンリーダー向け） |
| `data-label-checked`                    | `チェックあり`                                                                                                     | なし           | 複数選択時の選択中状態テキスト（スクリーンリーダー向け） |
| `data-announce-search-results`          | `{count}件の候補`                                                                                                  | `{count}`      | 検索結果件数のライブリージョン読み上げテキスト           |

`{actions}`は利用できる操作名に、`{count}`は検索結果の件数に置き換わります。

### UIを英語化する

```html
<dads-combobox-select
  class="dads-combobox-select"
  data-error-value-missing="Please select an option."
  data-label-placeholder="Select an option"
  data-label-no-results="No items found"
  data-label-sort-none="Current sort: None"
  data-label-sort-asc="Current sort: Ascending"
  data-label-sort-desc="Current sort: Descending"
  data-label-search-instruction="Press Tab to reach {actions}"
  data-label-search-instruction-joiner=" and "
  data-label-search-instruction-options="display options"
  data-label-selected="Selected"
  data-label-checked="Checked"
  data-announce-search-results="Search results: {count}"
>
  <!-- 内容は省略 -->
</dads-combobox-select>
```

検索欄のラベル、操作ボタンの文言、選択肢など、HTMLに直接記述しているテキストも翻訳してください。
