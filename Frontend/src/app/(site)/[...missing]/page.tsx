import { notFound } from "next/navigation";

/** Any address that is not a page. The site and the Studio are laid out separately, so this says which one answers. */
export const dynamic = "force-dynamic";
export default function Missing() {
  notFound();
}
