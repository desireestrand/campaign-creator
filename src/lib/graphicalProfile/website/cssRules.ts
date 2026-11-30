import "server-only";

import type { Container } from "postcss";
import postcss from "postcss";

export type CssDeclaration = { property: string; value: string };
export type CssStyleRule = {
  selectors: string[];
  declarations: CssDeclaration[];
};

export type ParsedCss = {
  styleRules: CssStyleRule[];
  fontFaces: CssDeclaration[][];
  parseFailed: boolean;
};

function declarationsOf(node: Container): CssDeclaration[] {
  const declarations: CssDeclaration[] = [];
  node.each((child) => {
    if (child.type === "decl") {
      declarations.push({
        property: child.prop.toLowerCase(),
        value: child.value.trim(),
      });
    }
  });
  return declarations;
}

export function parseCss(css: string): ParsedCss {
  const styleRules: CssStyleRule[] = [];
  const fontFaces: CssDeclaration[][] = [];

  let root: postcss.Root;
  try {
    root = postcss.parse(css);
  } catch {
    return { styleRules, fontFaces, parseFailed: true };
  }

  root.walkRules((rule) => {
    const parent = rule.parent;
    if (
      parent?.type === "atrule" &&
      /^(?:-\w+-)?keyframes$/i.test(parent.name)
    ) {
      return;
    }
    styleRules.push({
      selectors: rule.selectors,
      declarations: declarationsOf(rule),
    });
  });

  root.walkAtRules(/^font-face$/i, (atRule) => {
    fontFaces.push(declarationsOf(atRule));
  });

  return { styleRules, fontFaces, parseFailed: false };
}
