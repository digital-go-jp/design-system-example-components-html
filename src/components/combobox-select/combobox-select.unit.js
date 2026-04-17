import { describe, expect, test } from "vitest";
import {
  getPickerPlacement,
  matchesOption,
  sortOptions,
} from "./combobox-select.js";

describe("matchesOption", () => {
  const item = {
    label: "東京都 Model-10",
    sortKey: "とうきょうと",
    subLabel: "検索対象外",
    selected: false,
    disabled: true,
  };

  test.each([
    ["", true],
    ["  \t", true],
    ["東京都", true],
    [" MODEL-10 ", true],
    ["とうきょう", true],
    ["検索対象外", false],
    ["大阪", false],
    ["Model 10", false],
    [".*", false],
    ["<script>", false],
  ])("検索 %j → %s（無効項目も検索対象）", (query, expected) => {
    expect(matchesOption(item, query, false)).toBe(expected);
  });

  test.each([
    [false, false, "東京", true],
    [true, false, "東京", false],
    [true, true, "東京", true],
    [true, true, "大阪", false],
    [true, true, "", true],
    [true, false, "", false],
  ])(
    "選択済みのみ=%s、選択=%s、検索=%j → %s",
    (selectedOnly, selected, query, expected) => {
      expect(matchesOption({ ...item, selected }, query, selectedOnly)).toBe(
        expected,
      );
    },
  );

  test("sortKeyを省略でき、項目を変更しない", () => {
    const option = Object.freeze({ label: "ABC", selected: true });
    expect(matchesOption(option, "abc", true)).toBe(true);
    expect(matchesOption(option, "def", true)).toBe(false);
  });
});

describe("sortOptions", () => {
  const labels = (items) => items.map((item) => item.label);

  test.each([
    ["asc", ["Model-1", "Model-2", "Model-10"]],
    ["desc", ["Model-10", "Model-2", "Model-1"]],
    ["none", ["Model-10", "Model-1", "Model-2"]],
  ])("%s: 数字は数値として比較する", (direction, expected) => {
    const items = ["Model-10", "Model-1", "Model-2"].map((label) => ({
      label,
    }));
    expect(labels(sortOptions(items, items, direction))).toEqual(expected);
  });

  test("sortKeyを優先し、空ならラベルを使う", () => {
    const items = [
      { label: "青森県", sortKey: "あおもり" },
      { label: "東京都", sortKey: "とうきょう" },
      { label: "大阪府", sortKey: "" },
    ];
    expect(labels(sortOptions(items, items, "asc"))).toEqual([
      "青森県",
      "東京都",
      "大阪府",
    ]);
  });

  test("同じ比較キーの項目は安定順序を保つ", () => {
    const items = [
      { label: "A", value: "1" },
      { label: "a", value: "2" },
      { label: "Ａ", value: "3" },
    ];
    expect(sortOptions(items, items, "asc")).toEqual(items);
    expect(sortOptions(items, items, "desc")).toEqual(items);
  });

  test("グループの順序は変えず、グループ内と非所属項目を別々に並べる", () => {
    const group1 = {};
    const group2 = {};
    const items = [
      { label: "D", group: group1 },
      { label: "B", group: group1 },
      { label: "Z" },
      { label: "C", group: group2 },
      { label: "A", group: group2 },
      { label: "Y" },
    ];
    const asc = sortOptions(items, items, "asc");
    expect(labels(asc)).toEqual(["Y", "Z", "B", "D", "A", "C"]);
    expect(labels(sortOptions(asc, items, "desc"))).toEqual([
      "Z",
      "Y",
      "D",
      "B",
      "C",
      "A",
    ]);
    expect(sortOptions(asc, items, "none")).toEqual(items);
  });

  test("値が重複していても元の項目の同一性で順序を復元する", () => {
    const items = Object.freeze([
      Object.freeze({ value: "same", label: "Z", selected: true }),
      Object.freeze({ value: "same", label: "A", disabled: true }),
    ]);
    const sorted = sortOptions(items, items, "asc");
    expect(sorted[0]).toBe(items[1]);
    expect(sortOptions(sorted, items, "none")[0]).toBe(items[0]);
    expect(labels(items)).toEqual(["Z", "A"]);
    expect(sorted[1].selected).toBe(true);
    expect(sorted[0].disabled).toBe(true);
  });

  test.each(["none", "asc", "desc"])("%s: 空配列を扱える", (direction) => {
    expect(sortOptions([], [], direction)).toEqual([]);
  });
});

describe("getPickerPlacement", () => {
  test.each([
    [500, 600, "bottom"],
    [400, 600, "bottom"],
    [399, 400, "top"],
    [100, 399, "top"],
    [399, 100, "bottom"],
    [399, 399, "bottom"],
    [0, 0, "bottom"],
    [-10, 0, "top"],
  ])("下=%s、上=%s、最低高さ=400 → %s", (below, above, expected) => {
    expect(getPickerPlacement(below, above, 400)).toBe(expected);
  });
});
