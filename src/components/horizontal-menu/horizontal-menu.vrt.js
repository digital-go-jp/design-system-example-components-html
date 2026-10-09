import path from "node:path";
import { resetCssVrt } from "../../../tests/helpers/reset-css-vrt";

const { dirname } = import.meta;

resetCssVrt(
  "horizontal-menu-playground",
  path.join(dirname, "playground.html"),
);

resetCssVrt(
  "horizontal-menu-links-only",
  path.join(dirname, "links-only.html"),
);

resetCssVrt(
  "horizontal-menu-submenu-button",
  path.join(dirname, "submenu-button.html"),
);
