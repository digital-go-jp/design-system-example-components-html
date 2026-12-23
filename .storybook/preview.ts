import type { Preview } from "@storybook/html-vite";

import dadsTheme from "./dadsTheme";
import { Link } from "./Link";
import "invokers-polyfill";
import "../src/global.css";
import "./prose.css";

const preview: Preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    docs: {
      theme: dadsTheme,
      codePanel: true,
      components: {
        a: Link,
      },
      toc: {
        headingSelector: "h2, h3:not(#stories + div h3)",
        ignoreSelector: ".docs-story :is(h1, h2, h3, h4, h5, h6)",
        title: "目次",
      },
    },

    a11y: {
      // 'todo' - show a11y violations in the test UI only
      // 'error' - fail CI on a11y violations
      // 'off' - skip a11y checks entirely
      test: "todo",
    },
    options: {
      storySort: {
        order: [
          "Documents",
          ["はじめに", "導入方法", "HTML版の開発方針"],
          "Foundations",
          ["カラー", "タイポグラフィ", "エレベーション", "アイコン"],
          "Components",
          [
            "アコーディオン",
            "インプットテキスト",
            "引用ブロック",
            "カード",
            "箇条書きリスト",
            "画像",
            "カルーセル",
            "緊急時バナー",
            "検索ボックス",
            "コンボボックス（選択支援）",
            "スイッチ",
            "水平メニュー",
            "ステップ表示",
            "説明リスト",
            "セレクトボックス",
            "タブ",
            "チェックボックス",
            "チップラベル",
            "注釈ブロック",
            "ディスクロージャー",
            "ディバイダー",
            "テーブル／データテーブル",
            "テキストエリア",
            "ドロワー",
            "ノティフィケーションバナー",
            "パンくずナビゲーション",
            "ハンバーガーメニューボタン",
            "日付ピッカー",
            "ファイルアップロード／ドロップエリア",
            "フォームコントロールラベル",
            "プログレスインジケーター",
            "ページナビゲーション",
            "ボタン",
            "見出し",
            "メガメニュー",
            "メニューリスト",
            "メニューリストボックス",
            "モーダルダイアログ",
            "目次",
            "ユーティリティーリンク",
            "ラジオボタン",
            "ランゲージセレクター",
            "リソースリスト",
            "リンク",
            "*",
          ],
        ],
      },
    },
  },
};

export default preview;
