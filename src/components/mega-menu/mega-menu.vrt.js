import path from "node:path";
import { resetCssVrt } from "../../../tests/helpers/reset-css-vrt";

const { dirname } = import.meta;

resetCssVrt("mega-menu-normal", path.join(dirname, "normal.html"));

resetCssVrt("mega-menu-with-banners", path.join(dirname, "with-banners.html"));
