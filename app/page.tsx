import { ArticleCard } from "@/components/article-card";
import { CategoryBar } from "@/components/category-bar";
import { getHomeArticles } from "@/lib/supabase/queries/articles";

export default async function Home() {
  const articles = await getHomeArticles();
  return (
    <>
      <CategoryBar />
      <div className="mx-auto max-w-(--container-biasly) px-4 py-6 sm:px-6 sm:py-8">
        <h2 className="text-h2 font-bold text-text-primary">Top News</h2>
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map((article) => (
            <ArticleCard key={article.id} article={article} />
          ))}
        </div>
      </div>
    </>
  );
}
