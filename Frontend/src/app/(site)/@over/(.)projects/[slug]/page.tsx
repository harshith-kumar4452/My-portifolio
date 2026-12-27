import { notFound } from "next/navigation";
import { CaseStudy } from "@/components/case/CaseStudy";
import { Over } from "@/components/case/Over";
import { getContent, getLive } from "@/lib/content";
import { caseMeta } from "@/lib/content/case";
import { studies } from "@/lib/content/visible";

type Props = { params: Promise<{ slug: string }> };

export const generateStaticParams = async () => studies(await getLive()).map(({ id }) => ({ slug: id }));
export const generateMetadata = ({ params }: Props) => caseMeta(params);

/** The same case study, opened over the page it was chosen on. Its address leads to the page of its own. */
export default async function StudyOver({ params }: Props) {
  const { slug } = await params, c = await getContent(), p = studies(c).find((x) => x.id === slug);
  if (!p) notFound();
  return <Over id={p.id} name={p.name}><CaseStudy c={c} id={p.id} over /></Over>;
}
