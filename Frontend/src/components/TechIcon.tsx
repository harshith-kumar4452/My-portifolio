import {
  siC, siCloudinary, siCodeforces, siCplusplus, siCss, siDocker, siEthers, siExpress, siFastapi, siFirebase, siGit, siGithub, siGooglecalendar, siGooglegemini,
  siGooglemaps, siGsap, siHtml5, siJavascript, siJupyter, siLangchain, siLeaflet, siMongodb, siMui, siMysql, siNextdotjs, siNodedotjs, siNumpy, siOpenjdk,
  siOpenstreetmap, siPandas, siPolygon, siPostgresql, siPython, siPytorch, siReact, siRender, siRss, siScikitlearn, siSolidity, siSqlalchemy, siSqlite, siSupabase,
  siTailwindcss, siTensorflow, siThreedotjs, siTypescript, siVercel, siVite, siZod,
} from "simple-icons";

const ICONS: Record<string, { path: string; hex: string }> = {
  Python: siPython, JavaScript: siJavascript, TypeScript: siTypescript, Java: siOpenjdk, C: siC, "C++": siCplusplus,
  "scikit-learn": siScikitlearn, PyTorch: siPytorch, TensorFlow: siTensorflow, LangChain: siLangchain, "Gemini API": siGooglegemini, pandas: siPandas, NumPy: siNumpy,
  React: siReact, "React Native": siReact, "Next.js": siNextdotjs, "Tailwind CSS": siTailwindcss, "Three.js": siThreedotjs, HTML: siHtml5, CSS: siCss,
  "Node.js": siNodedotjs, Express: siExpress, FastAPI: siFastapi,
  PostgreSQL: siPostgresql, MongoDB: siMongodb, MySQL: siMysql, SQLite: siSqlite, Firebase: siFirebase, Supabase: siSupabase,
  Git: siGit, GitHub: siGithub, Docker: siDocker, Jupyter: siJupyter, Vercel: siVercel,
  // Further ones that only the case studies name.
  "HTML, CSS and JavaScript": siHtml5, "Next.js route": siNextdotjs, "Next.js routes": siNextdotjs, GSAP: siGsap, Leaflet: siLeaflet, "Material UI": siMui, Vite: siVite,
  SQLAlchemy: siSqlalchemy, Zod: siZod, Solidity: siSolidity, ethers: siEthers, Polygon: siPolygon, Render: siRender, RSS: siRss, OpenStreetMap: siOpenstreetmap, Cloudinary: siCloudinary,
  "Firebase Authentication": siFirebase, "Cloud Firestore": siFirebase, "Supabase Auth": siSupabase, "Google Maps": siGooglemaps, "Google Calendar": siGooglecalendar, Codeforces: siCodeforces,
};

export const hasLogo = (name: string) => Object.hasOwn(ICONS, name);

/** The brand mark for a technology, or nothing when it has none (SQL, RAG). `own` is one the owner has uploaded. */
export function TechIcon({ name, own }: { name: string; own?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- small, and the 3D balls read it from here
  if (own) return <img src={own} alt="" width={20} height={20} crossOrigin="anonymous" />;
  const icon = ICONS[name];
  if (!icon) return null;
  return <svg data-brand={"#" + icon.hex} viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d={icon.path} fill="var(--mark, currentColor)" style={{ "--brand": "#" + icon.hex } as React.CSSProperties} /></svg>;
}
