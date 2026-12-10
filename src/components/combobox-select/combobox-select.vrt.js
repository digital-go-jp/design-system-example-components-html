import path from "node:path";
import { expect } from "@playwright/test";
import { resetCssVrt } from "../../../tests/helpers/reset-css-vrt";

const { dirname } = import.meta;

for (const variant of ["playground", "optgroup"]) {
  resetCssVrt(
    `combobox-select-${variant}`,
    path.join(dirname, `${variant}.html`),
    {
      setup: async (page) => {
        await page.evaluate(() =>
          customElements.whenDefined("dads-combobox-select"),
        );
        await page.locator("[data-js-trigger]").click();
        const picker = page.locator("[data-js-picker]");
        await expect(picker).toHaveAttribute("data-positioned", "");
        await expect(picker).toHaveCSS("opacity", "1");
        await expect(
          page.getByRole("combobox", { name: "検索" }),
        ).toBeFocused();
        const firstOption = page.getByRole("option").first();
        await expect(firstOption).toBeVisible();
        if (variant === "multiple") {
          await firstOption.click();
          await expect(firstOption).toHaveAttribute("aria-selected", "true");
          await expect(picker).toBeVisible();
        }
      },
    },
  );
}
