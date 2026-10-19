import React from "react";
import { CopyButton } from "./copy-button";
import "../../components/table/table.css";
import "../../components/table/scroll-shadow";
import "./icons.css";

const prepareIcon = (source: string) => {
  const svg = source.trim();

  // Keep URL-safe SVG syntax readable, using single quotes so the URL can be
  // placed inside a double-quoted CSS url("…"). Encode URL delimiters and controls.
  const encodedSvg = svg
    .replace(/"/g, "'")
    .replace(/[%#<>\u0000-\u001f\u007f-\uffff]/g, encodeURIComponent);

  return {
    svg,
    dataUrl: `data:image/svg+xml,${encodedSvg}`,
  };
};

const sources = import.meta.glob<string>("./icons/*/*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});

const groups = [
  { id: "dads", title: "DADSアイコン" },
  { id: "material", title: "Material Symbols" },
  { id: "component", title: "コンポーネント用アイコン" },
].map((group) => ({
  ...group,
  icons: Object.entries(sources)
    .filter(([file]) => file.startsWith(`./icons/${group.id}/`))
    .sort(([a], [b]) => a.localeCompare(b, "en"))
    .map(([file, source]) => ({
      id: file
        .split("/")
        .pop()!
        .replace(/\.svg$/, ""),
      ...prepareIcon(source),
    })),
}));

export const IconList = () => {
  return (
    <>
      {groups.map((group) => (
        <>
          <h3 id={`icons-${group.id}`}>
            {group.title}（{group.icons.length}点）
          </h3>
          <dads-scroll-shadow
            className="dads-icon-list__scroll"
            role="region"
            aria-labelledby={`icons-${group.id}`}
          >
            <div className="dads-table dads-icon-list" data-size="dense">
              <table className="dads-table__table" data-cell-border="bottom">
                <thead>
                  <tr>
                    {["アイコン", "アイコンID", "SVG", "データURL"].map(
                      (label) => (
                        <th
                          key={label}
                          className="dads-table__col-header"
                          scope="col"
                        >
                          {label}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {group.icons.map((icon) => {
                    const rowId = `icon-${group.id}-${icon.id}`;
                    return (
                      <tr key={icon.id}>
                        <td>
                          <span
                            className="dads-icon-list__preview"
                            aria-hidden="true"
                            dangerouslySetInnerHTML={{ __html: icon.svg }}
                          />
                        </td>
                        <th scope="row" id={rowId}>
                          <code>{icon.id}</code>
                        </th>
                        {[
                          { label: "SVGをコピー", text: icon.svg },
                          { label: "データURLをコピー", text: icon.dataUrl },
                        ].map(({ label, text }) => (
                          <td key={label}>
                            {text !== null && (
                              <CopyButton
                                text={text}
                                label={label}
                                ariaDescribedby={rowId}
                              />
                            )}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </dads-scroll-shadow>
        </>
      ))}
    </>
  );
};
