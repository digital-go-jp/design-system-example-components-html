import { afterEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import "../../global.css";
import "./combobox-select.js";
import "./combobox-select.css";

// デモHTMLから独立した最小構造。Popover・フォーム・フォーカスは実ブラウザーを使う。
const defaultOptions = `
  <option value="">選択してください</option>
  <option value="tokyo" data-sort-key="とうきょう" data-sub-label="首都">東京都</option>
  <option value="osaka" disabled>大阪府</option>
  <option value="aomori" data-sort-key="あおもり">青森県</option>`;

function mount({
  options = defaultOptions,
  selectAttrs = "",
  hostAttrs = "",
  controls = true,
} = {}) {
  document.body.innerHTML = `
    <form id="test-form">
      <label for="prefecture">都道府県</label>
      <p id="support">居住地を選択</p>
      <fieldset>
        <dads-combobox-select class="dads-combobox-select" ${hostAttrs}>
          <span data-js-select><select id="prefecture" name="prefecture"
            aria-describedby="support" ${selectAttrs}>${options}</select></span>
          <button type="button" class="dads-combobox-select__trigger" data-js-trigger
            role="combobox" aria-haspopup="dialog" aria-expanded="false"></button>
          <div class="dads-combobox-select__picker" data-js-picker role="dialog"
            aria-label="選択" popover="auto" data-size="md">
            <span aria-live="polite" data-js-search-results-announcer></span>
            <span hidden data-js-search-label>検索</span>
            <input data-js-search-input role="combobox" aria-expanded="true" aria-autocomplete="list">
            ${
              controls
                ? `
              <button type="button" data-js-clear-button>選択解除</button>
              <button type="button" data-js-sort-button data-sort="none">
                <svg role="img" aria-label="現在：なし"></svg>並び替え
              </button>
              <label><input type="checkbox" data-js-selection-filter>選択済みのみ表示</label>
            `
                : ""
            }
            <div class="dads-combobox-select__listbox" data-js-listbox role="listbox" aria-label="候補"></div>
          </div>
          <template data-js-option-template>
            <div class="dads-combobox-select__option" role="option">
              <span class="dads-combobox-select__option-label" data-slot="label"></span>
              <span data-slot="subLabel"></span><span data-slot="checkState"></span>
            </div>
          </template>
          <template data-js-option-check-template><span aria-hidden="true">✓</span></template>
          <template data-js-group-child-icon-template><span aria-hidden="true">└</span></template>
        </dads-combobox-select>
      </fieldset>
      <div style="margin-left: 500px"><button type="submit">送信</button><button type="reset">リセット</button></div>
    </form>
    <button type="button" style="margin-left: 500px">外部</button>`;
  return document.querySelector("dads-combobox-select");
}

const trigger = () =>
  page.getByRole("combobox", { name: "都道府県", exact: true });
const search = () => page.getByRole("combobox", { name: "検索", exact: true });
const option = (name) => page.getByRole("option", { name, exact: true });
const listbox = () => document.querySelector("[data-js-listbox]");
const picker = () => document.querySelector("[data-js-picker]");
const form = () => document.querySelector("form");
const values = (name = "prefecture") => new FormData(form()).getAll(name);
const visibleLabels = () =>
  [...listbox().querySelectorAll('[role="option"]')]
    .filter((element) =>
      element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }),
    )
    .flatMap((element) =>
      [...element.querySelectorAll('[data-slot="label"]')].map(
        (label) => label.textContent,
      ),
    );

async function open() {
  await trigger().click();
  await expect.element(search()).toHaveFocus();
  await expect.element(trigger()).toHaveAttribute("aria-expanded", "true");
}

// 安全性の不変条件: リスト内のTab停止位置は常に一つで、非表示項目には置かない。
function expectTabStop(expected = document.activeElement) {
  const stops = [...listbox().querySelectorAll('[tabindex="0"]')];
  expect(stops).toEqual([expected]);
  expect(expected.hidden).toBe(false);
  expect(
    expected.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }),
  ).toBe(true);
  expect(listbox().tabIndex).toBe(-1);
}

function observeChanges(host) {
  const events = [];
  for (const type of ["input", "change"]) {
    form().addEventListener(type, (event) => {
      if (event.target === host) events.push([event.type, values()]);
    });
  }
  return events;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("初期化とアクセシブルな関連付け", () => {
  test("selectを置き換えてラベル・説明・フォーム属性を維持する", async () => {
    const host = mount({ selectAttrs: 'required aria-invalid="true"' });
    expect(host.querySelector("select")).toBeNull();
    expect(host.name).toBe("prefecture");
    expect(host.required).toBe(true);
    expect(form().checkValidity()).toBe(false);
    expect(values()).toEqual([""]);
    await expect.element(trigger()).toHaveAccessibleDescription("居住地を選択");
    await expect.element(trigger()).toHaveAttribute("aria-invalid", "true");
    await expect.element(trigger()).toHaveAttribute("aria-required", "true");
    await expect.element(trigger()).toHaveTextContent("選択してください");
    await expect
      .element(trigger())
      .toHaveAttribute("aria-controls", picker().id);
    await open();
    await expect
      .element(search())
      .toHaveAttribute("aria-controls", listbox().id);
    await expect
      .element(search())
      .toHaveAccessibleDescription("Tabキーで選択解除と表示オプション");
  });

  test("空値の選択肢のラベルを単一選択の未選択表示に引き継ぐ", async () => {
    mount({
      options: defaultOptions.replace("選択してください", "都道府県を絞り込む"),
    });
    await expect.element(trigger()).toHaveTextContent("都道府県を絞り込む");
    await open();
    expect(visibleLabels()).toEqual(["東京都", "大阪府", "青森県"]);
    await option("青森県").click();
    form().reset();
    await expect.element(trigger()).toHaveTextContent("都道府県を絞り込む");
  });

  test("data-label-placeholderは空値の選択肢のラベルより優先する", async () => {
    mount({ hostAttrs: 'data-label-placeholder="都道府県を選んでください"' });
    await expect
      .element(trigger())
      .toHaveTextContent("都道府県を選んでください");
  });

  test("複数選択では空値の選択肢のラベルを未選択表示に使わない", async () => {
    mount({
      selectAttrs: "multiple",
      options: defaultOptions.replace("選択してください", "値なし"),
    });
    await expect.element(trigger()).toHaveTextContent("選択してください");
    await open();
    await expect.element(option("値なし")).toBeVisible();
  });

  test("初期選択を表示・送信し、検索から選択済み項目に移動できる", async () => {
    mount({
      options:
        '<option value="a">A</option><option value="b" selected>B</option>',
    });
    expect(values()).toEqual(["b"]);
    await expect.element(trigger()).toHaveTextContent("B");
    await open();
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(option("B 選択中")).toHaveFocus();
    expectTabStop();
  });

  test("任意コントロールがなくても検索と選択ができる", async () => {
    mount({ controls: false });
    await open();
    await search().fill("あおもり");
    await option("青森県").click();
    expect(values()).toEqual(["aomori"]);
  });
});

describe("開閉の状態遷移", () => {
  test.each(["{ArrowDown}", "{ArrowUp}", "{Enter}", "{ }"])(
    "%sで閉→開となり検索にフォーカスする",
    async (key) => {
      mount();
      document.querySelector("[data-js-trigger]").focus();
      await userEvent.keyboard(key);
      await expect.element(search()).toHaveFocus();
      await expect.element(trigger()).toHaveAttribute("aria-expanded", "true");
    },
  );

  test.each(["Escape", "外部クリック", "トリガー"])(
    "%sで開→閉→再開でき、検索だけを初期化する",
    async (action) => {
      const host = mount({
        selectAttrs: "multiple",
        options: `
          <option value="tokyo" selected>東京都</option>
          <option value="osaka">大阪府</option>
          <option value="aomori" selected>青森県</option>`,
      });
      const events = observeChanges(host);
      await open();
      await page.getByRole("button", { name: /並び替え/ }).click();
      const filter = page.getByRole("checkbox", { name: "選択済みのみ表示" });
      await filter.click();
      expect(visibleLabels()).toEqual(["青森県", "東京都"]);
      await search().fill("東京");
      expect(visibleLabels()).toEqual(["東京都"]);
      if (action === "Escape") await userEvent.keyboard("{Escape}");
      else if (action === "外部クリック")
        await page.getByRole("button", { name: "外部", exact: true }).click();
      else await trigger().click();
      await expect.element(trigger()).toHaveAttribute("aria-expanded", "false");
      expect(picker().matches(":popover-open")).toBe(false);
      if (action === "Escape") await expect.element(trigger()).toHaveFocus();
      await open();
      await expect.element(search()).toHaveValue("");
      await expect.element(filter).toBeChecked();
      await expect
        .element(page.getByRole("button", { name: /並び替え/ }))
        .toHaveAttribute("data-sort", "asc");
      expect(visibleLabels()).toEqual(["青森県", "東京都"]);
      expect(values()).toEqual(["tokyo", "aomori"]);
      await expect.element(trigger()).toHaveTextContent("東京都 青森県");
      await expect
        .element(option("青森県 チェックあり"))
        .toHaveAttribute("aria-selected", "true");
      await expect
        .element(option("東京都 チェックあり"))
        .toHaveAttribute("aria-selected", "true");
      expectTabStop(option("青森県 チェックあり").element());
      expect(events).toEqual([]);
    },
  );
});

describe("主要な選択シナリオとフォーム連携", () => {
  test("キーボードだけで検索→選択→送信でき、選択時には送信しない", async () => {
    const host = mount({ selectAttrs: "required" });
    const events = observeChanges(host);
    const submittedValues = [];
    const submit = vi.fn((event) => {
      event.preventDefault();
      submittedValues.push(new FormData(event.target).getAll("prefecture"));
    });
    form().addEventListener("submit", submit);
    document.querySelector("[data-js-trigger]").focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(search()).toHaveFocus();
    await userEvent.keyboard("あおもり");
    await userEvent.keyboard("{Enter}");
    await expect.element(option("青森県")).toHaveFocus();
    expectTabStop();
    await userEvent.keyboard("{Enter}");
    await expect.element(trigger()).toHaveAttribute("aria-expanded", "false");
    await expect.element(trigger()).toHaveTextContent("青森県");
    await expect.element(trigger()).toHaveFocus();
    expect(values()).toEqual(["aomori"]);
    expect(form().checkValidity()).toBe(true);
    expect(events).toEqual([
      ["input", ["aomori"]],
      ["change", ["aomori"]],
    ]);
    expect(submit).not.toHaveBeenCalled();
    await userEvent.tab();
    await expect
      .element(page.getByRole("button", { name: "送信", exact: true }))
      .toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(submit).toHaveBeenCalledOnce();
    expect(submittedValues).toEqual([["aomori"]]);
  });

  test("クリックで単一選択を置き換え、解除で必須エラーに戻る", async () => {
    const host = mount({ selectAttrs: "required" });
    await open();
    await option("東京都 首都").click();
    await open();
    await option("青森県").click();
    expect(values()).toEqual(["aomori"]);
    expect(listbox().querySelectorAll('[aria-selected="true"]')).toHaveLength(
      1,
    );
    const events = observeChanges(host);
    await open();
    await page.getByRole("button", { name: "選択解除", exact: true }).click();
    await expect.element(trigger()).toHaveAttribute("aria-expanded", "false");
    await expect.element(trigger()).toHaveTextContent("選択してください");
    expect(values()).toEqual([""]);
    expect(form().checkValidity()).toBe(false);
    expect(events).toEqual([
      ["input", [""]],
      ["change", [""]],
    ]);
  });

  test("単一選択で選択済みの項目を再選択してもイベントは発火しない", async () => {
    const host = mount({ options: '<option value="aomori">青森県</option>' });
    const events = observeChanges(host);
    await open();
    await option("青森県 選択中").click();
    await expect.element(trigger()).toHaveAttribute("aria-expanded", "false");
    expect(values()).toEqual(["aomori"]);
    expect(events).toEqual([]);
  });

  test("未選択の状態で選択解除してもイベントは発火しない", async () => {
    const host = mount();
    const events = observeChanges(host);
    await open();
    await page.getByRole("button", { name: "選択解除", exact: true }).click();
    await expect.element(trigger()).toHaveAttribute("aria-expanded", "false");
    expect(values()).toEqual([""]);
    expect(events).toEqual([]);
  });

  test("複数選択は閉じず、再選択で解除し、置換後もフォーカスとイベントを保つ", async () => {
    const host = mount({
      selectAttrs: "multiple required",
      options: defaultOptions.replace(
        '<option value="">選択してください</option>',
        "",
      ),
    });
    const events = observeChanges(host);
    await open();
    await expect
      .element(page.getByRole("listbox"))
      .toHaveAttribute("aria-multiselectable", "true");
    await option("東京都 首都").click();
    await expect.element(option("東京都 首都 チェックあり")).toHaveFocus();
    expectTabStop();
    await userEvent.keyboard("{ }");
    await expect.element(option("東京都 首都")).toHaveFocus();
    expectTabStop();
    expect(values()).toEqual([]);
    expect(form().checkValidity()).toBe(false);
    await option("東京都 首都").click();
    await option("青森県").click();
    expect(values()).toEqual(["tokyo", "aomori"]);
    await expect.element(trigger()).toHaveTextContent("東京都 青森県");
    await expect.element(trigger()).toHaveAttribute("aria-expanded", "true");
    expect(events).toEqual([
      ["input", ["tokyo"]],
      ["change", ["tokyo"]],
      ["input", []],
      ["change", []],
      ["input", ["tokyo"]],
      ["change", ["tokyo"]],
      ["input", ["tokyo", "aomori"]],
      ["change", ["tokyo", "aomori"]],
    ]);
  });

  test.each(["クリック", "Enter", "Space"])(
    "無効な項目は%sで選択できず、イベントも発火しない",
    async (action) => {
      const host = mount();
      const events = observeChanges(host);
      await open();
      const disabled = option("大阪府").element();
      if (action === "クリック")
        disabled.click(); // aria-disabledに対する自動待機を避ける
      else {
        disabled.focus();
        await userEvent.keyboard(action === "Enter" ? "{Enter}" : "{ }");
      }
      expect(values()).toEqual([""]);
      expect(events).toEqual([]);
      await expect
        .element(option("大阪府"))
        .toHaveAttribute("aria-selected", "false");
      await expect.element(trigger()).toHaveAttribute("aria-expanded", "true");
    },
  );

  test("fieldsetの無効化で閉じ、送信対象から除外し、再有効化で復帰する", async () => {
    mount({ options: '<option value="tokyo" selected>東京都</option>' });
    await open();
    const fieldset = document.querySelector("fieldset");
    fieldset.disabled = true;
    await expect.element(trigger()).toBeDisabled();
    await expect.element(trigger()).toHaveAttribute("aria-expanded", "false");
    expect(values()).toEqual([]);
    fieldset.disabled = false;
    await expect.element(trigger()).toBeEnabled();
    expect(values()).toEqual(["tokyo"]);
    await open();
  });

  test("selectのdisabledを引き継ぎ、Tabでは送信ボタンへ進む", async () => {
    mount({ selectAttrs: "disabled" });
    await expect.element(trigger()).toBeDisabled();
    await userEvent.tab();
    await expect
      .element(page.getByRole("button", { name: "送信", exact: true }))
      .toHaveFocus();
    expect(values()).toEqual([]);
  });

  test("requiredの動的変更をトリガーとブラウザーの検証に反映する", async () => {
    const host = mount();
    expect(form().checkValidity()).toBe(true);
    host.required = true;
    expect(form().checkValidity()).toBe(false);
    await expect.element(trigger()).toHaveAttribute("aria-required", "true");
    host.required = false;
    expect(form().checkValidity()).toBe(true);
    await expect.element(trigger()).toHaveAttribute("aria-required", "false");
  });

  test("外部formへの関連付けとnameをselectから引き継ぐ", async () => {
    mount({ selectAttrs: 'form="external-form"' });
    const externalForm = document.createElement("form");
    externalForm.id = "external-form";
    document.body.append(externalForm);
    await open();
    await option("青森県").click();
    expect(new FormData(form()).getAll("prefecture")).toEqual([]);
    expect(new FormData(externalForm).getAll("prefecture")).toEqual(["aomori"]);
  });

  test("選択済みフィルターのEnterはフォームを送信しない", async () => {
    mount();
    const submit = vi.fn((event) => event.preventDefault());
    form().addEventListener("submit", submit);
    await open();
    const filter = page.getByRole("checkbox", { name: "選択済みのみ表示" });
    await filter.click();
    await userEvent.keyboard("{Enter}");
    await expect.element(filter).toHaveFocus();
    expect(submit).not.toHaveBeenCalled();
  });
});

describe("フォーカス遷移と検索", () => {
  test("矢印・Home・Endの各遷移でTab停止位置を一つに保ち、末尾を越えない", async () => {
    mount();
    await open();
    for (const [key, name] of [
      ["{ArrowDown}", "東京都 首都"],
      ["{ArrowDown}", "大阪府"], // 無効項目も読み上げのためフォーカス可能
      ["{End}", "青森県"],
      ["{ArrowDown}", "青森県"],
      ["{ArrowUp}", "大阪府"],
      ["{Home}", "東京都 首都"],
    ]) {
      await userEvent.keyboard(key);
      await expect.element(option(name)).toHaveFocus();
      expectTabStop();
      expect(values()).toEqual([""]);
    }
    await userEvent.keyboard("{ArrowUp}");
    await expect.element(search()).toHaveFocus();
  });

  test("開いている間はTabで循環し、Escapeで閉じれば外へ進める", async () => {
    mount();
    await open();
    for (const target of [
      page.getByRole("button", { name: "選択解除", exact: true }),
      page.getByRole("button", { name: /並び替え/ }),
      page.getByRole("checkbox", { name: "選択済みのみ表示" }),
      option("東京都 首都"),
      trigger(),
    ]) {
      await userEvent.tab();
      await expect.element(target).toHaveFocus();
    }
    await userEvent.tab({ shift: true });
    await expect.element(option("東京都 首都")).toHaveFocus();
    expectTabStop();
    await userEvent.tab();
    await userEvent.tab();
    await expect.element(search()).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect.element(trigger()).toHaveFocus();
    await userEvent.tab();
    await expect
      .element(page.getByRole("button", { name: "送信", exact: true }))
      .toHaveFocus();
  });

  test("文字キーを候補で入力すると検索に移動し、絞り込む", async () => {
    mount({
      options:
        '<option value="">未選択</option><option value="a">Alpha</option><option value="b">Beta</option>',
    });
    await open();
    await userEvent.keyboard("{ArrowDown}b");
    await expect.element(search()).toHaveFocus();
    await expect.element(search()).toHaveValue("b");
    expect(visibleLabels()).toEqual(["Beta"]);
    expectTabStop(option("Beta").element());
  });

  test("検索結果ゼロでもフォーカス・読み上げを保ち、検索を消すと復帰できる", async () => {
    mount({
      hostAttrs:
        'data-label-no-results="該当なし" data-announce-search-results="候補は{count}件"',
    });
    await open();
    await search().fill("該当しない検索");
    const noResults = option("該当なし");
    await expect.element(noResults).toHaveAttribute("aria-disabled", "true");
    await expect
      .element(document.querySelector("[data-js-search-results-announcer]"))
      .toHaveTextContent("候補は0件");
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(noResults).toHaveFocus();
    expectTabStop();
    await userEvent.keyboard("{Enter}");
    expect(values()).toEqual([""]);
    await userEvent.keyboard("{ArrowUp}");
    await search().fill("東京");
    expect(visibleLabels()).toEqual(["東京都"]);
    await expect.element(option("東京都 首都")).toBeVisible();
    await expect
      .element(listbox().querySelector('[data-value="osaka"]'))
      .not.toBeVisible();
    await expect
      .element(listbox().querySelector('[data-value="aomori"]'))
      .not.toBeVisible();
    expect(listbox().querySelector("mark").textContent).toBe("東京");
    await expect.element(search()).toHaveFocus();
    await search().fill("");
    expect(visibleLabels()).toEqual(["東京都", "大阪府", "青森県"]);
    expect(listbox().querySelector("mark")).toBeNull();
  });

  test("検索と選択済みフィルターをANDで適用し、非該当グループの見出しを隠す", async () => {
    mount({
      selectAttrs: "multiple",
      options: `
      <optgroup label="関東"><option value="tokyo" selected>東京都</option></optgroup>
      <optgroup label="東北"><option value="aomori" selected>青森県</option><option value="iwate">岩手県</option></optgroup>`,
    });
    await open();
    await page.getByRole("checkbox", { name: "選択済みのみ表示" }).click();
    expect(visibleLabels()).toEqual(["東京都", "青森県"]);
    await search().fill("青森");
    expect(visibleLabels()).toEqual(["青森県"]);
    await expect
      .element(listbox().querySelector('[data-value="tokyo"]'))
      .not.toBeVisible();
    await expect
      .element(listbox().querySelector('[data-value="iwate"]'))
      .not.toBeVisible();
    const headings = [
      ...listbox().querySelectorAll(".dads-combobox-select__group-label"),
    ];
    expect(
      headings.map((element) => [element.textContent, element.hidden]),
    ).toEqual([
      ["関東", true],
      ["東北", false],
    ]);
    await expect.element(headings[0]).not.toBeVisible();
    await expect.element(headings[1]).toBeVisible();
    await expect
      .element(option("青森県 （東北） チェックあり"))
      .toHaveAttribute("aria-selected", "true");
  });

  test("IME変換中は絞り込みやEnter移動をせず、確定時に絞り込む", async () => {
    mount();
    await open();
    const input = search().element();
    input.dispatchEvent(
      new CompositionEvent("compositionstart", { bubbles: true }),
    );
    input.value = "青森";
    input.dispatchEvent(
      new InputEvent("input", { bubbles: true, isComposing: true }),
    );
    input.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        isComposing: true,
      }),
    );
    expect(visibleLabels()).toEqual(["東京都", "大阪府", "青森県"]);
    expect(document.activeElement).toBe(input);
    input.dispatchEvent(
      new CompositionEvent("compositionend", { bubbles: true, data: "青森" }),
    );
    expect(visibleLabels()).toEqual(["青森県"]);
    expect(document.activeElement).toBe(input);
  });

  test("項目のラベル・検索文字をHTMLとして解釈しない", async () => {
    const host = mount();
    host.setOptions([
      { value: "safe", label: '<img src=x onerror="alert(1)">' },
    ]);
    await open();
    await search().fill("<img");
    expect(visibleLabels()).toEqual(['<img src=x onerror="alert(1)">']);
    expect(listbox().querySelector("img")).toBeNull();
    expect(listbox().querySelector("mark").textContent).toBe("<img");
  });

  test.each([
    [-99, false],
    [0, false],
    [99, false],
    [100, true],
  ])("IME確定との差が%s msのEnterでは候補移動=%s", async (delta, moves) => {
    mount();
    await open();
    const input = search().element();
    // OSのIMEは自動操作しない。ブラウザーごとのイベント順を時刻付きで再現する。
    const composition = new CompositionEvent("compositionend", {
      bubbles: true,
    });
    Object.defineProperty(composition, "timeStamp", { value: 1000 });
    input.dispatchEvent(composition);
    const key = new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true,
    });
    Object.defineProperty(key, "timeStamp", { value: 1000 + delta });
    input.dispatchEvent(key);
    expect(document.activeElement).toBe(
      moves ? option("東京都 首都").element() : input,
    );
  });
});

describe("並び替え・外部API・ライフサイクル", () => {
  test("並び替えを循環しても検索・選択・Tab停止位置を維持する", async () => {
    const host = mount({
      options:
        '<option value="same" selected>Z-10</option><option value="same">Z-2</option><option value="a">Alpha</option>',
    });
    const events = observeChanges(host);
    await open();
    await search().fill("z");
    for (const [state, expected, label] of [
      ["asc", ["Z-2", "Z-10"], "現在：昇順"],
      ["desc", ["Z-10", "Z-2"], "現在：降順"],
      ["none", ["Z-10", "Z-2"], "現在：なし"],
    ]) {
      await page.getByRole("button", { name: /並び替え/ }).click();
      expect(visibleLabels()).toEqual(expected);
      await expect
        .element(page.getByRole("button", { name: /並び替え/ }))
        .toHaveFocus();
      await expect
        .element(page.getByRole("button", { name: /並び替え/ }))
        .toHaveAttribute("data-sort", state);
      await expect
        .element(page.getByRole("img", { name: label }))
        .toBeInTheDocument();
      expectTabStop(option("Z-10 選択中").element());
      expect(values()).toEqual(["same"]);
    }
    expect(events).toEqual([]);
  });

  test("default-sortを初期表示に適用する", async () => {
    mount({ hostAttrs: 'default-sort="asc"' });
    await open();
    expect(visibleLabels()).toEqual(["青森県", "東京都", "大阪府"]);
    await expect
      .element(page.getByRole("img", { name: "現在：昇順" }))
      .toBeInTheDocument();
  });

  test("グループ間にある非所属項目も並び替えの一巡後に元の位置へ戻る", async () => {
    mount({
      options: `
      <option value="">未選択</option>
      <optgroup label="G"><option value="z">Z</option><option value="a">A</option></optgroup>
      <option value="x">X</option>`,
    });
    await open();
    const original = [...listbox().children].map((element) =>
      element.textContent.trim(),
    );
    await page.getByRole("button", { name: /並び替え/ }).click();
    expect(visibleLabels()).toEqual(["X", "A", "Z"]);
    await page.getByRole("button", { name: /並び替え/ }).click();
    expect(visibleLabels()).toEqual(["X", "Z", "A"]);
    await page.getByRole("button", { name: /並び替え/ }).click();
    expect(
      [...listbox().children].map((element) => element.textContent.trim()),
    ).toEqual(original);
  });

  test("setOptionsにも現在の並び替えを適用し、データ更新時はイベントを発火しない", async () => {
    const host = mount({ hostAttrs: 'default-sort="asc"' });
    const events = observeChanges(host);
    await open();
    host.setOptions([
      { value: "z", label: "Z" },
      { value: "a", label: "A", selected: true },
    ]);
    expect(visibleLabels()).toEqual(["A", "Z"]);
    expect(values()).toEqual(["a"]);
    expect(events).toEqual([]);
  });

  test("setOptionsは単一選択を一つに正規化し、開いている検索・フォーカスを復旧する", async () => {
    const host = mount();
    const events = observeChanges(host);
    await open();
    await search().fill("県");
    await userEvent.keyboard("{ArrowDown}");
    host.setOptions([
      { value: "tokyo", label: "東京都", selected: true },
      {
        group: "東北",
        items: [{ value: "iwate", label: "岩手県", selected: true }],
      },
    ]);
    expect(visibleLabels()).toEqual(["岩手県"]);
    await expect.element(option("岩手県 （東北）")).toHaveFocus();
    expectTabStop();
    expect(values()).toEqual(["tokyo"]);
    expect(events).toEqual([]);
  });

  test("setOptionsの無効グループ・空配列を描画し、再設定で復帰する", async () => {
    const host = mount();
    await open();
    host.setOptions([
      { group: "無効", disabled: true, items: [{ value: "x", label: "X" }] },
    ]);
    await expect
      .element(option("X （無効）"))
      .toHaveAttribute("aria-disabled", "true");
    await userEvent.keyboard("{ArrowDown}");
    host.setOptions([]);
    await expect.element(option("項目がありません")).toHaveFocus();
    expectTabStop();
    host.setOptions([{ value: "y", label: "Y" }]);
    await expect.element(option("Y")).toHaveFocus();
    expectTabStop();
  });

  test.each([false, true])(
    "フォームのresetで初期選択に戻り、変更イベントは発火しない（multiple=%s）",
    async (multiple) => {
      const host = mount({
        selectAttrs: multiple ? "multiple" : "",
        options:
          '<option value="a" selected>A</option><option value="b">B</option>',
      });
      await open();
      await option("B").click();
      const events = observeChanges(host);
      await page.getByRole("button", { name: "リセット", exact: true }).click();
      expect(values()).toEqual(["a"]);
      await expect.element(trigger()).toHaveTextContent("A");
      expect(listbox().querySelectorAll('[aria-selected="true"]')).toHaveLength(
        1,
      );
      expect(events).toEqual([]);
    },
  );

  test("setOptionsで設定した選択を新たなreset先として使う", () => {
    const host = mount();
    host.setOptions([
      { value: "a", label: "A", selected: true },
      { value: "b", label: "B" },
    ]);
    host.formStateRestoreCallback("b", "restore");
    form().reset();
    expect(values()).toEqual(["a"]);
  });

  test("状態復元では重複値のうち一つだけ選び、nullは現在の選択を維持する", () => {
    const host = mount({
      options:
        '<option value="">未選択</option><option value="x">X1</option><option value="x">X2</option>',
    });
    const events = observeChanges(host);
    // 履歴復元のコールバック契約を直接検証。実際の履歴ナビゲーションとは区別する。
    host.formStateRestoreCallback("x", "restore");
    expect(values()).toEqual(["x"]);
    expect(listbox().querySelectorAll('[aria-selected="true"]')).toHaveLength(
      1,
    );
    expect(document.querySelector("[data-js-trigger]").textContent.trim()).toBe(
      "X1",
    );
    host.formStateRestoreCallback(null, "restore");
    expect(values()).toEqual(["x"]);
    host.formStateRestoreCallback("unknown", "restore");
    expect(values()).toEqual([""]);
    expect(events).toEqual([]);
  });

  test("複数選択のFormData復元は自分のnameの値だけを使用する", () => {
    const host = mount({
      selectAttrs: "multiple",
      options:
        '<option value="a">A</option><option value="b">B</option><option value="c">C</option>',
    });
    const state = new FormData();
    state.append("prefecture", "a");
    state.append("prefecture", "c");
    state.append("other", "b");
    host.formStateRestoreCallback(state, "restore");
    expect(values()).toEqual(["a", "c"]);
  });

  test("再接続でUIやリスナーを重複させず、選択を保持する", async () => {
    const host = mount({
      selectAttrs: "multiple",
      options:
        '<option value="a" selected>A</option><option value="b">B</option>',
    });
    const events = observeChanges(host);
    host.remove();
    document.querySelector("fieldset").append(host);
    expect(host.querySelectorAll("[data-js-picker]")).toHaveLength(1);
    expect(values()).toEqual(["a"]);
    await open();
    await option("B").click();
    expect(values()).toEqual(["a", "b"]);
    expect(events).toEqual([
      ["input", ["a", "b"]],
      ["change", ["a", "b"]],
    ]);
    await expect.element(option("B チェックあり")).toHaveFocus();
    expectTabStop();
  });
});

describe("実レイアウトとの結合", () => {
  const viewport = document.documentElement;
  const margin = 8;
  const overlap = 1;
  // 検索欄32px + mdの候補3行 + ピッカーとリストの境界線。
  const threeRowHeight = 32 + 53 * 3 + 3;
  const triggerRect = () => trigger().element().getBoundingClientRect();
  const pickerRect = () => picker().getBoundingClientRect();
  const expectAbove = () =>
    expect
      .poll(() => pickerRect().bottom)
      .toBeCloseTo(triggerRect().top + overlap, 0);
  const expectBelow = () =>
    expect
      .poll(() => pickerRect().top)
      .toBeCloseTo(triggerRect().bottom - overlap, 0);

  async function withViewport(width, height, run) {
    const { innerWidth, innerHeight } = window;
    try {
      await page.viewport(width, height);
      await run();
    } finally {
      await page.viewport(innerWidth, innerHeight);
    }
  }

  function mountPositioning({ controls = false } = {}) {
    const host = mount({
      controls,
      options: `<option value="">未選択</option>${Array.from(
        { length: 20 },
        (_, index) => `<option value="${index + 1}">候補 ${index + 1}</option>`,
      ).join("")}`,
    });
    host.style.width = "280px";
    trigger().element().dataset.size = "md";
    const input = document.querySelector("[data-js-search-input]");
    input.style.cssText = "box-sizing: border-box; height: 2rem";
    document.querySelector("[data-js-search-results-announcer]").className =
      "dads-u-visually-hidden";
    if (controls) {
      const actions = document.createElement("div");
      actions.className = "dads-combobox-select__controls";
      input.after(actions);
      while (actions.nextElementSibling !== listbox()) {
        actions.append(actions.nextElementSibling);
      }
      for (const child of actions.children) child.style.width = "8rem";
      actions.querySelector("svg").style.cssText = "width: 1rem; height: 1rem";
    }
    return host;
  }

  function mountInScroller() {
    const host = mountPositioning();
    const scroller = document.createElement("div");
    scroller.style.cssText =
      "position: fixed; inset: 0; padding-left: 24px; overflow: auto";
    scroller.innerHTML =
      '<div style="height: 150vh"></div><div style="height: 150vh"></div>';
    host.before(scroller);
    scroller.lastElementChild.before(host);
    return {
      scroller,
      scrollTriggerTo(top) {
        scroller.scrollTop += triggerRect().top - top;
        expect(triggerRect().top).toBeCloseTo(top, 0);
      },
    };
  }

  test.each(["bottom", "top"])(
    "画面%s側に空きがある場合の配置と最小幅",
    async (placement) => {
      mount();
      const host = document.querySelector("dads-combobox-select");
      host.style.cssText = `position: fixed; left: 40px; width: 200px; ${placement === "bottom" ? "top: 20px" : "bottom: 20px"}`;
      await open();
      const triggerRect = document
        .querySelector("[data-js-trigger]")
        .getBoundingClientRect();
      const pickerRect = picker().getBoundingClientRect();
      expect(pickerRect.width).toBe(280);
      expect(pickerRect.left).toBeCloseTo(triggerRect.left, 0);
      if (placement === "bottom")
        expect(pickerRect.top).toBeCloseTo(triggerRect.bottom - 1, 0);
      else expect(pickerRect.bottom).toBeCloseTo(triggerRect.top + 1, 0);
    },
  );

  test("右揃えとスクロール祖先への追従を実測する", async () => {
    const host = mount();
    const scroller = document.createElement("div");
    scroller.style.cssText =
      "height: 300px; overflow: auto; margin-top: 40px; padding-left: 160px";
    host.before(scroller);
    scroller.append(host);
    const spacer = document.createElement("div");
    spacer.style.height = "1000px";
    scroller.append(spacer);
    picker().dataset.pickerAlign = "end";
    await open();
    const triggerElement = document.querySelector("[data-js-trigger]");
    expect(picker().getBoundingClientRect().right).toBeCloseTo(
      triggerElement.getBoundingClientRect().right,
      0,
    );
    const initialTop = picker().getBoundingClientRect().top;
    scroller.scrollTop = 20;
    await expect
      .poll(() => picker().getBoundingClientRect().top)
      .toBeCloseTo(initialTop - 20, 0);
    expect(picker().getBoundingClientRect().right).toBeCloseTo(
      triggerElement.getBoundingClientRect().right,
      0,
    );
    await userEvent.keyboard("{Escape}");
    await expect.element(trigger()).toHaveAttribute("aria-expanded", "false");
    const closedTop = picker().style.top;
    scroller.scrollTop = 40;
    // 描画フレームを待ち、閉じたピッカーの追従リスナーが解除されていることも確認する。
    await new Promise(requestAnimationFrame);
    expect(picker().style.top).toBe(closedTop);
  });

  test("操作欄がなく、下に候補5行分が収まれば、上の空きが大きくても下に開く", async () => {
    await withViewport(640, 760, async () => {
      const { scrollTriggerTo } = mountInScroller();
      scrollTriggerTo(390);
      await open();
      await expectBelow();
    });
  });

  test("上に開いたパネルは、絞り込んで高さが変わってもトリガーに接する", async () => {
    const { scrollTriggerTo } = mountInScroller();
    scrollTriggerTo(viewport.clientHeight - 120);
    await open();
    await expectAbove();
    const initialHeight = pickerRect().height;
    await search().fill("候補 20");
    expect(visibleLabels()).toEqual(["候補 20"]);
    expect(pickerRect().height).toBeLessThan(initialHeight);
    await expectAbove();
  });

  test("上に開いたパネルは、スクロールで上下の空きが逆転しても方向と候補3行分の高さを保つ", async () => {
    const { scrollTriggerTo } = mountInScroller();
    scrollTriggerTo(viewport.clientHeight - 120);
    await open();
    await expectAbove();

    scrollTriggerTo(60);
    await expect.poll(() => pickerRect().top).toBeCloseTo(margin, 0);
    expect(pickerRect().height).toBeCloseTo(threeRowHeight, 0);
    expect(listbox().scrollHeight).toBeGreaterThan(listbox().clientHeight);
  });

  test("下に開いたパネルは空きが減るとトリガーに重なり、絞り込むと再び接する", async () => {
    const { scrollTriggerTo } = mountInScroller();
    scrollTriggerTo(60);
    await open();
    await expectBelow();

    scrollTriggerTo(viewport.clientHeight - 180);
    await expect
      .poll(() => pickerRect().bottom)
      .toBeCloseTo(viewport.clientHeight - margin, 0);
    expect(pickerRect().height).toBeCloseTo(threeRowHeight, 0);
    expect(pickerRect().top).toBeLessThan(triggerRect().bottom - overlap);
    await search().fill("候補 20");
    await expectBelow();
  });

  test("上下が狭いときは候補3行分の高さで開き、画面を縮めるとパネル全体がスクロールする", async () => {
    await withViewport(640, 340, async () => {
      const { scrollTriggerTo } = mountInScroller();
      scrollTriggerTo(162);
      await open();
      expect(pickerRect().height).toBeCloseTo(threeRowHeight, 0);
      expect(pickerRect().top).toBeCloseTo(margin, 0);

      await page.viewport(640, 180);
      await expect
        .poll(() => pickerRect().height)
        .toBeCloseTo(180 - margin * 2, 0);
      expect(pickerRect().top).toBeCloseTo(margin, 0);
      expect(picker().scrollHeight).toBeGreaterThan(picker().clientHeight);

      await userEvent.keyboard("{ArrowDown}{End}");
      const last = option("候補 20");
      await expect.element(last).toHaveFocus();
      expect(last.element().getBoundingClientRect().bottom).toBeLessThanOrEqual(
        pickerRect().bottom,
      );
      await userEvent.keyboard("{Enter}");
      expect(values()).toEqual(["20"]);
    });
  });

  test("開いたまま文字を拡大して操作欄が折り返しても、操作欄に移動できる", async () => {
    await withViewport(320, 360, async () => {
      const { fontSize } = viewport.style;
      try {
        viewport.style.fontSize = "16px";
        const host = mountPositioning({ controls: true });
        host.style.cssText += ";position: fixed; top: 20px; left: 16px";
        await open();
        const controls = picker().querySelector(
          ".dads-combobox-select__controls",
        );
        const initialHeight = controls.getBoundingClientRect().height;
        expect(pickerRect().top).toBeGreaterThan(margin);

        viewport.style.fontSize = "32px";
        await expect
          .poll(() => pickerRect().height)
          .toBeCloseTo(360 - margin * 2, 0);
        expect(controls.getBoundingClientRect().height).toBeGreaterThan(
          initialHeight,
        );
        await userEvent.keyboard("{Tab}{Tab}{Tab}");
        const filter = page.getByRole("checkbox", { name: "選択済みのみ表示" });
        await expect.element(filter).toHaveFocus();
        expect(
          filter.element().getBoundingClientRect().bottom,
        ).toBeLessThanOrEqual(pickerRect().bottom);
        await userEvent.keyboard("{ }");
        await expect.element(filter).toBeChecked();
      } finally {
        viewport.style.fontSize = fontSize;
      }
    });
  });

  test("トリガーが画面下に出ても、上に開いたパネルの高さには上限がある", async () => {
    await withViewport(640, 480, async () => {
      const { scroller, scrollTriggerTo } = mountInScroller();
      scrollTriggerTo(viewport.clientHeight - 120);
      await open();
      await expectAbove();

      scroller.scrollTop = 0;
      expect(triggerRect().top).toBeGreaterThan(viewport.clientHeight);
      await expectAbove();
      expect(
        pickerRect().height + triggerRect().height - overlap + margin * 2,
      ).toBeCloseTo(viewport.clientHeight, 0);
    });
  });

  test("開いたまま画面を縮めても、横幅を縮めて左右の余白を保つ", async () => {
    await withViewport(360, 800, async () => {
      const host = mountPositioning();
      host.style.cssText = "position: fixed; top: 20px; right: 0; width: 120px";
      await open();
      expect(pickerRect().right).toBeCloseTo(
        viewport.getBoundingClientRect().width - margin,
        0,
      );
      expect(pickerRect().width).toBeCloseTo(280, 0);

      await page.viewport(260, 480);
      await expect
        .poll(() => pickerRect().width)
        .toBeCloseTo(viewport.getBoundingClientRect().width - margin * 2, 0);
      expect(pickerRect().left).toBeCloseTo(margin, 0);
      await expectBelow();
    });
  });

  test("終端揃えでも左にはみ出す場合は画面端に余白を保つ", async () => {
    const host = mountPositioning();
    host.style.cssText = "position: fixed; top: 20px; left: 0; width: 120px";
    picker().dataset.pickerAlign = "end";
    await open();
    expect(pickerRect().left).toBeCloseTo(margin, 0);
    expect(pickerRect().width).toBeCloseTo(280, 0);
  });

  test("画面サイズが変わらなくてもトリガーの幅に追従する", async () => {
    const host = mountPositioning();
    host.style.cssText = "position: fixed; top: 20px; left: 24px; width: 360px";
    await open();
    expect(pickerRect().width).toBeCloseTo(360, 0);

    host.style.width = "300px";
    await expect.poll(() => pickerRect().width).toBeCloseTo(300, 0);
    expect(pickerRect().left).toBeCloseTo(triggerRect().left, 0);
  });
});
