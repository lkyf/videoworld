"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function RootRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    const navLang = typeof navigator !== "undefined" ? navigator.language.toLowerCase() : "zh";
    const target = navLang.startsWith("zh") ? "/zh" : "/zh";
    router.replace(target);
  }, [router]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="text-2xl font-bold text-slate-900 dark:text-white">
        Video<span className="text-brand-600 dark:text-brand-400">World</span>
      </div>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        可控视频生成与世界模型深度研究站 · Controllable Video Generation &amp; World Models
      </p>
      <div className="flex items-center gap-3">
        <Link href="/zh" className="btn-primary text-xs">
          进入中文站 (/zh)
        </Link>
        <Link href="/en" className="btn-ghost text-xs">
          Enter English (/en)
        </Link>
      </div>
    </main>
  );
}
