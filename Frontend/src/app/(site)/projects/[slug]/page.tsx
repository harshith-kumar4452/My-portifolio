import { notFound } from "next/navigation";
import { CaseStudy } from "@/components/case/CaseStudy";
import { getContent, getLive } from "@/lib/content";
import { caseMeta } from "@/lib/content/case";
import { studies } from "@/lib/content/visible";
import { SITE_URL } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

export const generateStaticParams = async () => studies(await getLive()).map(({ id }) => ({ slug: id }));
export const generateMetadata = ({ params }: Props) => caseMeta(params);

export default async function StudyPage({ params }: Props) {
  const { slug } = await params, c = await getContent(), p = studies(c).find((x) => x.id === slug);
  if (!p) notFound();
  const about = {
    "@context": "https://schema.org",
    "@type": p.code ? "SoftwareSourceCode" : "SoftwareApplication",
    name: p.name,
    description: p.summary,
    url: `${SITE_URL}/projects/${p.id}`,
    author: { "@type": "Person", name: c.profile.name, url: SITE_URL },
    ...(p.code ? { codeRepository: p.code, programmingLanguage: p.stack } : { applicationCategory: p.tags.join(", "), installUrl: p.live }),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(about).replace(/</g, "\\u003c") }} />
      <CaseStudy c={c} id={p.id} />
    </>
  );
}
