import React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import SEO from "../components/Seo";

const Nyo = dynamic(() => import("../components/nyo/Nyo"), { ssr: false });

const NotFound = () => {
  return (
    <>
    <SEO pageTitle="Page Not Found" description="The page you are looking for could not be found." noindex />
    <Nyo lost />
    <main className="error_page">
      <div className="hero">
        <div className="content">
          <div className="error-code" data-aos="fade-up" data-aos-duration="1200">
            404
          </div>
          <h1 data-aos="fade-up" data-aos-duration="1200">
            Page not found
          </h1>
          <p data-aos="fade-up" data-aos-duration="1200" data-aos-delay="50">
            The page you are looking for could not be found.
          </p>

          <Link
            href="/"
            className="button"
            data-aos="fade-up"
            data-aos-duration="1200"
            data-aos-delay="100"
          >
            <span className="button-text">BACK TO HOME</span>
            <span className="button-icon fa fa-arrow-right" aria-hidden="true" />
          </Link>
        </div>
      </div>
      {/* End .hero */}
    </main>
    </>
  );
};

export default NotFound;
