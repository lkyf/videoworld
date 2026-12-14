"use client";

import { useState } from "react";

export default function PaperActionButtons({
  arxivId,
  titleEn,
  authors,
  year,
  lang,
}: {
  arxivId?: string;
  titleEn: string;
  authors: string[];
  year: string;
  lang: string;
}) {
  const [copiedBib, setCopiedBib] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const copyBibtex = () => {
    const key = (authors[0]?.split(" ").pop() || "author").toLowerCase() + year + (arxivId || "").slice(-4);
    const bib = `@article{${key},\n  title={${titleEn}},\n  author={${authors.join(" and ")}},\n  journal={arXiv preprint arXiv:${arxivId || "2025"}},\n  year={${year}}\n}`;
    navigator.clipboard?.writeText(bib).then(() => {
      setCopiedBib(true);
      setTimeout(() => setCopiedBib(false), 1800);
    });
  };

  const copyShare = () => {
    navigator.clipboard?.writeText(window.location.href).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={copyBibtex} className="btn-ghost text-xs">
        {copiedBib ? "BibTeX ✓" : lang === "zh" ? "复制 BibTeX" : "Copy BibTeX"}
      </button>
      <button type="button" onClick={copyShare} className="btn-ghost text-xs">
        {copiedLink ? (lang === "zh" ? "链接已复制 ✓" : "Copied ✓") : lang === "zh" ? "分享解读" : "Share"}
      </button>
    </div>
  );
}
