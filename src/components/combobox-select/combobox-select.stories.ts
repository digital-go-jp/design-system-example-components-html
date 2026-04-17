import type { Meta, StoryObj } from "@storybook/html-vite";
import { HtmlFragment } from "../../helpers/html-fragment";

import "../select/select.css";
import "../button/button.css";
import "../checkbox/checkbox.css";
import "../input-text/input-text.css";
import "../form-control-label/form-control-label.css";
import "./combobox-select.css";
import "./combobox-select.js";
import playground from "./playground.html?raw";
import multiple from "./multiple.html?raw";
import optgroup from "./optgroup.html?raw";
import withFormControlLabel from "./with-form-control-label.html?raw";

import "../textarea/textarea.css";
import "../radio/radio.css";
import "../date-picker/date-picker.css";
import "../date-picker/date-picker.js";
import "../file-upload/file-upload.css";
import "../file-upload/file-upload.js";

const meta = {
  title: "Components/コンボボックス（選択支援）",
} satisfies Meta;

export default meta;

interface ComboboxSelectPlaygroundProps {
  width: string;
  size: "sm" | "md" | "lg";
  disabled: boolean;
  clearable: boolean;
  sortable: boolean;
  selectionFilter: boolean;
  subLabel: boolean;
}

export const Playground: StoryObj<ComboboxSelectPlaygroundProps> = {
  render: (args) => {
    const fragment = new HtmlFragment(playground, ".dads-combobox-select");
    const combobox = fragment.root;
    const select = combobox.querySelector(".dads-select__select");
    const trigger = combobox.querySelector(".dads-combobox-select__trigger");
    const picker = combobox.querySelector(".dads-combobox-select__picker");
    const searchInput = combobox.querySelector(".dads-input-text__input");

    if (!select) throw new Error();
    if (!trigger) throw new Error();
    if (!picker) throw new Error();
    if (!searchInput) throw new Error();

    combobox.setAttribute("style", `width: ${args.width}`);

    select.setAttribute("data-size", args.size);
    trigger.setAttribute("data-size", args.size);
    picker.setAttribute("data-size", args.size);
    searchInput.setAttribute("data-size", args.size);

    if (args.disabled) {
      select.setAttribute("disabled", "");
    }

    if (!args.clearable) {
      const clearBtn = combobox.querySelector("[data-js-clear-button]");
      clearBtn?.remove();
    }

    if (!args.sortable) {
      const sortBtn = combobox.querySelector("[data-js-sort-button]");
      sortBtn?.remove();
    }

    if (!args.subLabel) {
      for (const el of combobox.querySelectorAll("option[data-sub-label]")) {
        el.removeAttribute("data-sub-label");
      }
    }

    if (!args.selectionFilter) {
      const filter = combobox.querySelector(
        ".dads-combobox-select__selection-filter",
      );
      filter?.remove();
    }

    // Remove controls wrapper if empty
    const controls = combobox.querySelector(".dads-combobox-select__controls");
    if (controls && controls.children.length === 0) {
      controls.remove();
    }

    return fragment.toString({ trimBlankLines: true });
  },
  argTypes: {
    width: { control: "text" },
    size: {
      control: { type: "radio" },
      options: ["sm", "md", "lg"],
    },
    disabled: { control: "boolean" },
    clearable: { control: "boolean" },
    sortable: { control: "boolean" },
    selectionFilter: { control: "boolean" },
    subLabel: { control: "boolean" },
  },
  args: {
    width: "440px",
    size: "md",
    disabled: false,
    clearable: true,
    sortable: true,
    selectionFilter: true,
    subLabel: true,
  },
};

export const Multiple = () =>
  new HtmlFragment(multiple, ".dads-combobox-select").toString();

export const Optgroup = () =>
  new HtmlFragment(optgroup, ".dads-combobox-select").toString();

export const WithFormControlLabel = () =>
  new HtmlFragment(withFormControlLabel, ".dads-form-control-label").toString();
