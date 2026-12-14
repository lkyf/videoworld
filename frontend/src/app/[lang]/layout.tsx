import Footer from "@/components/Footer";
import Header from "@/components/Header";
import { normalizeLang, SUPPORTED_LANGS } from "@/lib/i18n";
import { buildSearchCorpus } from "@/lib/serverData";

export function generateStaticParams() {
  return SUPPORTED_LANGS.map((lang) => ({ lang }));
}

export default function LangLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { lang: string };
}) {
  const lang = normalizeLang(params.lang);
  const searchCorpus = buildSearchCorpus();

  return (
    <div className="flex min-h-screen flex-col">
      <Header lang={lang} searchCorpus={searchCorpus} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 sm:px-6 lg:px-8">
        {children}
      </main>
      <Footer lang={lang} />
    </div>
  );
}
