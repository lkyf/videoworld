import renderMathInElement from "katex/contrib/auto-render";
import "katex/dist/katex.min.css";

const DELIMITERS = [
  { left: "$$", right: "$$", display: true },
  { left: "$", right: "$", display: false },
];

export function renderMath(container: HTMLElement): void {
  renderMathInElement(container, {
    delimiters: DELIMITERS,
    throwOnError: false,
    strict: false,
  });
}
