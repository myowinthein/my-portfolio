import React from "react";
import { firstName, lastName, position, resumeURL, roleTags, summary } from "../../config";
import heroImage from "../../../public/assets/img/hero/hero-bg.jpg";
import heroImgMobile from "../../../public/assets/img/hero/hero-photo.jpeg";
import Image from "next/image";

const fullName = `${firstName} ${lastName}`;

const Hero = () => {
  return (
    <div className="row home-details-container align-items-center">
      <div className="col-lg-4 bg position-fixed d-none d-lg-block">
        <Image src={heroImage} alt="" fill priority
          sizes="(min-width: 992px) 33vw, 0px"
          style={{ objectFit: 'cover', objectPosition: 'top', borderRadius: 'inherit' }} />
      </div>
      <div className="col-12 col-lg-8 offset-lg-4 home-details  text-center text-lg-start">
        <div>
          <Image
            src={heroImgMobile}
            className="img-fluid main-img-mobile d-sm-block d-lg-none"
            alt={fullName}
            priority
            sizes="(max-width: 991px) 100vw, 0px"
          />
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
