import type { Meta, StoryObj } from "@storybook/html-vite";
import { HtmlFragment } from "../../helpers/html-fragment";
import "@oddbird/popover-polyfill";

import "../horizontal-menu/horizontal-menu.css";
import "../link/link.css";
import "./mega-menu.css";
import "./mega-menu.js";
import "../menu-list/menu-list.css";

import normal from "./normal.html?raw";
import decorated from "./decorated.html?raw";
import withBanners from "./with-banners.html?raw";
import withCloseButton from "./with-close-button.html?raw";

const meta = {
  title: "Components/メガメニュー",
  beforeEach: async (context) => {
    return () => {
      context.canvasElement
        .querySelector<HTMLElement>(
          ".dads-mega-menu:is(:popover-open, .\\:popover-open)",
        )
        ?.hidePopover();
    };
  },
} satisfies Meta;

export default meta;

export const Normal: StoryObj = {
  render: () => {
    return new HtmlFragment(
      normal,
      ".horizontal-menu-container, style",
    ).toString();
  },
  play: async ({ canvasElement }) => {
    canvasElement
      .querySelector<HTMLButtonElement>("button[popovertarget]")
      ?.click();
  },
};

export const Decorated: StoryObj = {
  render: () => {
    return new HtmlFragment(
      decorated,
      ".horizontal-menu-container, style",
    ).toString();
  },
  play: async ({ canvasElement }) => {
    canvasElement
      .querySelector<HTMLButtonElement>("button[popovertarget]")
      ?.click();
  },
};

export const WithBanners: StoryObj = {
  render: () => {
    return new HtmlFragment(
      withBanners,
      ".horizontal-menu-container, style",
    ).toString();
  },
  play: async ({ canvasElement }) => {
    canvasElement
      .querySelector<HTMLButtonElement>("button[popovertarget]")
      ?.click();
  },
};

export const WithCloseButton: StoryObj = {
  render: () => {
    return new HtmlFragment(
      withCloseButton,
      ".horizontal-menu-container, style",
    ).toString();
  },
  play: async ({ canvasElement }) => {
    canvasElement
      .querySelector<HTMLButtonElement>("button[popovertarget]")
      ?.click();
  },
};
