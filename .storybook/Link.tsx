import type { ComponentProps } from "react";

export const Link = (props: ComponentProps<"a">) => {
  const { children, href, target, ...rest } = props;
  const isExternal = typeof href === "string" && /^https?:\/\//.test(href);
  const isHash = typeof href === "string" && href.startsWith("#");

  return (
    <a
      className="sbdocs-a"
      href={href}
      target={
        isHash ? "_self" : (target ?? (isExternal ? "_blank" : undefined))
      }
      {...rest}
    >
      {children}
    </a>
  );
};
