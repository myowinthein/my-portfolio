import Head from "next/head";
import { position, metaTitle, metaDescription, metaImage, metaImageAlt, siteURL, fullName, nickname, linkedinURL, githubURL, mediumURL } from "../config";

const homeURL = new URL('/', siteURL).href;
const person = {
  "@type": "Person",
  "@id": `${homeURL}#person`,
  name: fullName,
  alternateName: nickname,
  jobTitle: position,
  url: homeURL,
  image: new URL('/assets/img/hero/hero-photo.jpeg', homeURL).href,
  sameAs: [linkedinURL, githubURL, mediumURL],
};

const SEO = ({ pageTitle, description = metaDescription, canonicalPath = '/', image = metaImage, imageAlt = metaImageAlt, noindex = false, profile = true }) => {
  const title = pageTitle ? `${pageTitle} | ${position}` : metaTitle;
  const canonicalURL = new URL(canonicalPath, homeURL).href;
  const imageURL = new URL(image, homeURL).href;
  const pageSchema = {
    "@context": "https://schema.org",
    "@type": profile ? "ProfilePage" : "WebPage",
    "@id": `${canonicalURL}#page`,
    url: canonicalURL,
    name: title,
    description,
    isPartOf: { "@type": "WebSite", "@id": `${homeURL}#website`, url: homeURL, name: metaTitle },
    ...(profile ? { mainEntity: person } : {}),
  };
  return (
    <Head>
      <title>{title}</title>
      <meta name="description" content={description} key="description" />
      <meta name="robots" content={noindex ? 'noindex, follow' : 'index, follow'} key="robots" />
      <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
      {!noindex && <link rel="canonical" href={canonicalURL} key="canonical" />}

      <meta property="og:type" content="website" />
      {!noindex && <meta property="og:url" content={canonicalURL} />}
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={imageURL} />
      <meta property="og:image:alt" content={imageAlt} />

      <meta name="twitter:card" content="summary_large_image" />
      {!noindex && <meta name="twitter:url" content={canonicalURL} />}
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={imageURL} />
      <meta name="twitter:image:alt" content={imageAlt} />

      {!noindex && <script type="application/ld+json" key="schema" dangerouslySetInnerHTML={{ __html: JSON.stringify(pageSchema).replace(/</g, '\\u003c') }} />}
      <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    </Head>
  );
};

export default SEO;
