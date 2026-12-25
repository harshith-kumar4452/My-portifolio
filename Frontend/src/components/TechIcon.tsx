import {
  siC, siCplusplus, siCss, siDocker, siExpress, siFastapi, siFirebase, siGit, siGithub, siGooglegemini, siHtml5, siJavascript,
  siJupyter, siLangchain, siMongodb, siMysql, siNextdotjs, siNodedotjs, siNumpy, siOpenjdk, siPandas, siPostgresql,
  siPython, siPytorch, siReact, siScikitlearn, siSqlite, siSupabase, siTailwindcss, siTensorflow, siThreedotjs, siTypescript, siVercel,
} from "simple-icons";

const ICONS: Record<string, { path: string }> = {
  Python: siPython, JavaScript: siJavascript, TypeScript: siTypescript, Java: siOpenjdk, C: siC, "C++": siCplusplus,
  "scikit-learn": siScikitlearn, PyTorch: siPytorch, TensorFlow: siTensorflow, LangChain: siLangchain, "Gemini API": siGooglegemini, pandas: siPandas, NumPy: siNumpy,
  React: siReact, "React Native": siReact, "Next.js": siNextdotjs, "Tailwind CSS": siTailwindcss, "Three.js": siThreedotjs, HTML: siHtml5, CSS: siCss,
  "Node.js": siNodedotjs, Express: siExpress, FastAPI: siFastapi,
  PostgreSQL: siPostgresql, MongoDB: siMongodb, MySQL: siMysql, SQLite: siSqlite, Firebase: siFirebase, Supabase: siSupabase,
  Git: siGit, GitHub: siGithub, Docker: siDocker, Jupyter: siJupyter, Vercel: siVercel,
};

/** The brand mark for a technology, or nothing when it has none (SQL, RAG). */
export function TechIcon({ name }: { name: string }) {
  const icon = ICONS[name];
  if (!icon) return null;
  return <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d={icon.path} fill="currentColor" /></svg>;
}
