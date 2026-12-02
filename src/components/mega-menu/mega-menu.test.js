import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import "../horizontal-menu/horizontal-menu.css";
import "./mega-menu.css";
import "./mega-menu.js";

const menuHTML = (id, name) => `
  <li class="dads-horizontal-menu__item">
    <button class="dads-horizontal-menu__item-inner" type="button" popovertarget="${id}">${name}</button>
    <dads-mega-menu id="${id}" class="dads-mega-menu" popover="auto">
      <div class="dads-mega-menu__title"><h2 class="dads-mega-menu__heading">${name}</h2></div>
      <div class="dads-mega-menu__menu"><a href="#${id}">${name}のリンク</a></div>
      <div class="dads-mega-menu__menu"><a href="#${id}-other">${name}の別のリンク</a></div>
      <button type="button" popovertarget="${id}" popovertargetaction="hide">閉じる</button>
    </dads-mega-menu>
  </li>`;

const menu = (id = "menu-1") => document.getElementById(id);
const opener = (id = "menu-1") =>
  document.querySelector(
    `button[popovertarget="${id}"]:not([popovertargetaction="hide"])`,
  );
const navigation = () =>
  document.querySelector("[data-js-mega-menu-navigation]");
const rect = (id = "menu-1") => menu(id).getBoundingClientRect();
const viewportWidth = () =>
  document.documentElement.getBoundingClientRect().width;
const open = async (name = "メニュー1") => {
  await page.getByRole("button", { name, exact: true }).click();
};

beforeEach(() => {
  document.body.innerHTML = `
    <button type="button" id="before-navigation">前のボタン</button>
    <nav aria-label="メイン" style="margin-left: 32px; margin-top: 24px">
      <ul class="dads-horizontal-menu" data-js-mega-menu-navigation style="width: 600px; max-width: calc(100% - 16px)">
        ${menuHTML("menu-1", "メニュー1")}
        ${menuHTML("menu-2", "メニュー2")}
        ${menuHTML("menu-3", "メニュー3")}
      </ul>
    </nav>
    <button type="button" id="after-navigation" style="position: fixed; right: 16px; bottom: 16px">外部のボタン</button>`;
});

afterEach(() => {
  document.body.innerHTML = "";
  document.body.style.height = "";
  window.scrollTo(0, 0);
});

describe("MegaMenu", () => {
  test("初期状態ではパネルが非表示になる", () => {
    expect(getComputedStyle(menu()).display).toBe("none");
    expect(opener().getAttribute("aria-expanded")).toBe("false");
  });

  test("展開ボタンで開閉するとaria-expandedを同期する", async () => {
    await open();
    await expect.poll(() => menu().matches(":popover-open")).toBe(true);
    await expect.element(opener()).toHaveAttribute("aria-expanded", "true");
    await open();
    await expect.poll(() => menu().matches(":popover-open")).toBe(false);
    await expect.element(opener()).toHaveAttribute("aria-expanded", "false");
  });

  test.each([2, 3])(
    "メニュー%sに切り替えると展開状態を同期する",
    async (number) => {
      await open();
      await open(`メニュー${number}`);
      await expect.poll(() => menu().matches(":popover-open")).toBe(false);
      await expect
        .poll(() => menu(`menu-${number}`).matches(":popover-open"))
        .toBe(true);
      await expect.element(opener()).toHaveAttribute("aria-expanded", "false");
      await expect
        .element(opener(`menu-${number}`))
        .toHaveAttribute("aria-expanded", "true");
    },
  );

  test("Tabでパネルの外へ移動しても閉じない", async () => {
    await open("メニュー3");
    menu("menu-3").querySelector("button").focus();
    await userEvent.tab();
    expect(document.activeElement.id).toBe("after-navigation");
    expect(menu("menu-3").matches(":popover-open")).toBe(true);
  });

  test("Shift+Tabで水平メニューの外へ移動しても閉じない", async () => {
    await open();
    opener().focus();
    await userEvent.tab({ shift: true });
    expect(document.activeElement.id).toBe("before-navigation");
    expect(menu().matches(":popover-open")).toBe(true);
  });

  test("JavaScriptで外側へフォーカスを移動しても閉じない", async () => {
    await open();
    document.getElementById("after-navigation").focus();
    expect(menu().matches(":popover-open")).toBe(true);
  });

  test("ポインターがパネルと水平メニューを離れても閉じない", async () => {
    await open();
    menu().dispatchEvent(new PointerEvent("pointerleave"));
    navigation().dispatchEvent(new PointerEvent("pointerleave"));
    expect(menu().matches(":popover-open")).toBe(true);
  });

  test("外側クリックで閉じる", async () => {
    await open();
    await page.getByRole("button", { name: "外部のボタン" }).click();
    await expect.poll(() => menu().matches(":popover-open")).toBe(false);
  });

  test("Escapeキーで閉じる", async () => {
    await open();
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => menu().matches(":popover-open")).toBe(false);
  });

  test("閉じるボタンで閉じる", async () => {
    await open();
    await page.getByRole("button", { name: "閉じる", exact: true }).click();
    await expect.poll(() => menu().matches(":popover-open")).toBe(false);
    await expect.element(opener()).toHaveAttribute("aria-expanded", "false");
  });

  test.each([1, 2, 3])(
    "メニュー%sを先頭項目の左端から領域全体の幅で表示する",
    async (number) => {
      await open(`メニュー${number}`);
      await expect
        .poll(() => rect(`menu-${number}`).top)
        .toBe(navigation().getBoundingClientRect().bottom);
      expect(rect(`menu-${number}`).left).toBe(
        navigation().firstElementChild.getBoundingClientRect().left,
      );
      expect(rect(`menu-${number}`).width).toBe(
        navigation().getBoundingClientRect().width,
      );
    },
  );

  test("showPopover()で直接開いても水平メニューを起点にする", async () => {
    document.getElementById("after-navigation").focus();
    menu("menu-2").showPopover();
    await expect
      .element(opener("menu-2"))
      .toHaveAttribute("aria-expanded", "true");
    await expect
      .poll(() => rect("menu-2").top)
      .toBe(navigation().getBoundingClientRect().bottom);
    expect(rect("menu-2").left).toBe(
      navigation().firstElementChild.getBoundingClientRect().left,
    );
  });

  test("右端にはみ出す領域は画面内に移動する", async () => {
    navigation().style.position = "fixed";
    navigation().style.left = `${viewportWidth() - 200}px`;
    await open();
    await expect.poll(() => rect().right).toBe(viewportWidth() - 16);
  });

  test("画面幅より広い領域でもパネルの幅を制限する", async () => {
    navigation().style.width = "2000px";
    navigation().style.maxWidth = "none";
    await open();
    await expect.poll(() => rect().left).toBe(16);
    expect(rect().right).toBe(viewportWidth() - 16);
  });

  test("左端の外にある領域でも左側の余白を確保する", async () => {
    navigation().style.position = "fixed";
    navigation().style.left = "-20px";
    menu().showPopover();
    await expect.element(opener()).toHaveAttribute("aria-expanded", "true");
    expect(rect().left).toBe(16);
  });

  test("ウィンドウのresizeイベントで水平メニューの幅を再計算する", async () => {
    await open();
    await expect.element(opener()).toHaveAttribute("aria-expanded", "true");
    navigation().style.width = "300px";
    window.dispatchEvent(new Event("resize"));
    await expect.poll(() => rect().width).toBe(300);
  });

  test("スクロールに追従する", async () => {
    await open();
    await expect.element(opener()).toHaveAttribute("aria-expanded", "true");
    document.body.style.height = "2000px";
    window.scrollTo(0, 20);
    await expect
      .poll(() => rect().top)
      .toBe(navigation().getBoundingClientRect().bottom);
    window.scrollTo(0, 0);
    document.body.style.height = "";
  });

  test("再接続後も位置調整と開閉状態の同期が動作する", async () => {
    const panel = menu();
    panel.remove();
    opener().after(panel);
    await open();
    await expect.element(opener()).toHaveAttribute("aria-expanded", "true");
    await expect
      .poll(() => rect().top)
      .toBe(navigation().getBoundingClientRect().bottom);
    expect(rect().width).toBe(navigation().getBoundingClientRect().width);
  });
});
