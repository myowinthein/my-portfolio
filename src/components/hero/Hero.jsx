import React from "react";
import Head from "next/head";
import { fullName, position, resumeURL, roleTags, summary } from "../../config";
import heroImage from "../../../public/assets/img/hero/hero-bg.jpg";
import heroImgMobile from "../../../public/assets/img/hero/hero-photo.jpeg";
import { unstable_getImgProps } from "next/image";

const { props: desktopPortrait } = unstable_getImgProps({
  src: heroImage, alt: "", sizes: "33vw",
});
const { props: mobilePortrait } = unstable_getImgProps({
  src: heroImgMobile, alt: fullName, sizes: "(max-width: 576px) 180px, 220px", loading: "eager",
});

const Hero = () => {
  return (
    <div className="row home-details-container align-items-center">
      <Head>
        <link key="desktop-portrait" rel="preload" as="image" media="(min-width: 992px)"
          imageSrcSet={desktopPortrait.srcSet} imageSizes={desktopPortrait.sizes}
          href={desktopPortrait.srcSet ? undefined : desktopPortrait.src} />
        <link key="mobile-portrait" rel="preload" as="image" media="(width < 992px)"
          imageSrcSet={mobilePortrait.srcSet} imageSizes={mobilePortrait.sizes}
          href={mobilePortrait.srcSet ? undefined : mobilePortrait.src} />
      </Head>
      <div className="col-12 col-lg-8 offset-lg-4 home-details  text-center text-lg-start">
        <picture className="hero-portrait bg main-img-mobile" style={{
          '--portrait-preview-desktop': `url("${heroImage.blurDataURL}")`,
          '--portrait-preview-mobile': `url("${heroImgMobile.blurDataURL}")`,
        }}>
          <source media="(min-width: 992px)" srcSet={desktopPortrait.srcSet ?? desktopPortrait.src} sizes={desktopPortrait.sizes} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img {...mobilePortrait} alt={fullName} fetchpriority="high" />
        </picture>
        <div className="hero-copy">
          <h1 className="poppins-font">
            <span className="d-block text-uppercase">{fullName}</span>
            <span className="hero-position">{position}</span>
          </h1>
          <div className="hero-credentials open-sans-font">
            {roleTags.map((tag, i) => (
              <span className="credential-item" key={i}>
                {i > 0 && <span className="credential-separator" aria-hidden="true">·</span>}
                {tag}
              </span>
            ))}
          </div>
          {summary.map((description, i) => (
            <p className={`open-sans-font${i === 0 ? " hero-intro" : ""}`} key={i}>{description}</p>
          ))}
          <a className="button" href={resumeURL} rel="noopener noreferrer">
            <span className="button-text">View Resume</span>
            <span className="button-icon fa fa-arrow-up-right-from-square" aria-hidden="true"></span>
          </a>
        </div>
      </div>
    </div>
  );
};

export default Hero;
