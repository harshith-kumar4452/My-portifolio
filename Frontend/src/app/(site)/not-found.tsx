import Link from "next/link";

export default function NotFound() {
  return (
    <div className="missing">
      <h1>That page isn&rsquo;t here.</h1>
      <p>The site was redesigned, so an old link may have moved.</p>
      <Link className="btn solid" href="/">Go to the home page</Link>
    </div>
  );
}
