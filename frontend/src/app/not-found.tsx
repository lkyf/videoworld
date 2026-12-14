import Link from "next/link";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="font-mono text-4xl font-extrabold text-brand-600 dark:text-brand-400">404</div>
      <h1 className="text-xl font-bold text-slate-900 dark:text-white">
        页面不存在 · Page Not Found
      </h1>
      <div className="flex gap-3">
        <Link href="/zh" className="btn-primary text-xs">
          返回中文首页
        </Link>
        <Link href="/en" className="btn-ghost text-xs">
          English Home
        </Link>
      </div>
    </div>
  );
}
