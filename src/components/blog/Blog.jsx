import React, { useEffect, useId, useRef, useState } from "react";
import Modal from "react-modal";
import ExternalTextLink from "../ExternalTextLink";
import { decorateExternalTextLink } from "../../../utils/linkDecoration";
import { mediumURL } from "../../config";
import useData from "../../hooks/useData";
import useBodyScrollLock from "../../hooks/useBodyScrollLock";
import useReducedMotion from "../../hooks/useReducedMotion";
import useExpandableList from "../../hooks/useExpandableList";
import Image from "next/image";
import { sanitizeHtml } from "../../../utils/sanitizeHtml";

const selectedArticles = [
  {
    title: 'What the Software Industry Taught Me Over the Years (Part 1)',
    href: 'https://myowinthein.medium.com/ကာရီရာ-တစ်-ပူး-အပိုင်း-၁-25948c6be1d0',
  },
  {
    title: 'From Linux Terminal to the Apple Ecosystem',
    href: 'https://myowinthein.medium.com/why-i-migrate-back-to-macos-from-linux-a1d318b03167',
  },
];

const stripTrackingImages = (node) => {
  if (!node) return;
  node.querySelectorAll('img').forEach(img => {
    const remove = () => (img.closest('figure') || img).remove();
    if (img.src.includes('medium.com/_/stat')) { remove(); return; }
    if (img.complete && img.naturalWidth === 0) { remove(); return; }
    img.addEventListener('error', remove, { once: true });
  });
};

const feedLinkHrefs = new WeakMap();
const prepareArticleLinks = (node, articleUrl) => {
  if (!node) return;
  node.querySelectorAll('a[href]').forEach((link) => {
    link.removeAttribute('target');
    const href = feedLinkHrefs.get(link) ?? link.getAttribute('href');
    feedLinkHrefs.set(link, href);
    if (!href || href.startsWith('#')) return;
    try {
      const url = new URL(href, articleUrl);
      if (!['http:', 'https:'].includes(url.protocol)) return;
      link.href = url.href;
      if (url.origin !== window.location.origin && link.textContent.trim() && !link.querySelector('.article-external-icon')) {
        decorateExternalTextLink(link);
      }
    } catch { /* An invalid feed URL is not a verified reference. */ }
  });
};

const Blog = () => {
  const reducedMotion = useReducedMotion();
  const { singleData, isOpen, setIsOpen, blogsData, isLoading, hasError, retryBlogs, handleBlogsData } = useData();
  const { visible: visibleArticles, showAll, toggle: showRemainingArticles } = useExpandableList(blogsData, 6);
  const [retrying, setRetrying] = useState(false);
  const [dialogOverlay, setDialogOverlay] = useState(null);
  const retryButtonRef = useRef(null);
  const retryResultRef = useRef(null);
  const firstAdditionalArticleRef = useRef(null);
  const excerptRef = useRef(null);
  const titleRef = useRef(null);
  const titleId = useId();
  const handleClose = () => setIsOpen(false);

  useBodyScrollLock(isOpen || Boolean(dialogOverlay));

  const handleRetry = () => {
    if (retrying || isLoading) return;
    setRetrying(true);
    retryBlogs();
  };

  useEffect(() => {
    if (!retrying || isLoading) return;
    if (!hasError && document.activeElement === retryButtonRef.current) {
      retryResultRef.current?.focus();
    }
    setRetrying(false);
  }, [hasError, isLoading, retrying]);

  useEffect(() => {
    if (showAll) firstAdditionalArticleRef.current?.focus({ preventScroll: true });
  }, [showAll]);

  useEffect(() => {
    Modal.setAppElement("#__next");
  }, []);

  // react-modal mounts its portal content one render after Blog's own
  // effects run (ModalPortal opens via componentDidMount -> setState), so
  // excerptRef.current can still be null the first time this effect fires.
  // The callback ref below covers that first-mount case; this effect
  // covers later content changes (switching posts) on an already-mounted node.
  const setExcerptRef = (node) => {
    excerptRef.current = node;
    if (isOpen) {
      stripTrackingImages(node);
      prepareArticleLinks(node, singleData?.link);
    }
  };

  useEffect(() => {
    if (!isOpen || !excerptRef.current) return;
    stripTrackingImages(excerptRef.current);
    prepareArticleLinks(excerptRef.current, singleData?.link);
  }, [isOpen, singleData]);
  const hasMoreArticles = visibleArticles.length < blogsData.length;
  const mediumLink = (
    <p className="writing-footer">
      Explore more posts on&nbsp;
      <ExternalTextLink
        className="preview-link"
        rel="noopener noreferrer nofollow"
        href={mediumURL}
      >
        Medium
      </ExternalTextLink>
      .
    </p>
  );

  return (
    <>
      <noscript><style>{'.blog-loading { display: none; }'}</style></noscript>
      {(hasError || retrying) && (
        <div className="writing-state">
          {isLoading ? (
            <p role="status">Loading articles...</p>
          ) : hasError && (
            <p role="alert">Unable to load articles. Please try again.</p>
          )}
          <button type="button" className="writing-retry" ref={retryButtonRef}
            aria-disabled={retrying || isLoading} onClick={handleRetry}>Try again</button>
        </div>
      )}
      {isLoading && !retrying && (
        <div className="blog-loading" role="status">
          <span className="blog-spinner" aria-hidden="true"></span>
          <span>Loading articles...</span>
        </div>
      )}
      {!isLoading && !hasError && (blogsData.length === 0 ? (
        <p className="writing-state" role="status" tabIndex={-1} ref={retryResultRef}>No articles available.</p>
      ) : (
        <div className="row">
          {visibleArticles.map((item, index) => (
            <div
              key={item.id}
              className="col-12 col-md-6 col-lg-6 col-xl-4 mb-30"
            >
              <article className="post-container">
                <div className="post-thumb">
                  <div className="post-image">
                    {item.img && (
                      <Image
                        loader={({ src }) => src}
                        src={item.img}
                        width={800}
                        height={500}
                        alt={item.title}
                      />
                    )}
                  </div>
                </div>
                <div className="post-content">
                  <div className="entry-header">
                    <h3>
                      <a
                        href={item.link}
                        className="post-open"
                        ref={index === 0 ? retryResultRef : index === 6 ? firstAdditionalArticleRef : null}
                        aria-haspopup="dialog"
                        onClick={(event) => {
                          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button > 0) return;
                          event.preventDefault();
                          event.currentTarget.focus({ preventScroll: true });
                          handleBlogsData(item.id);
                        }}
                      >
                        {item.title}
                      </a>
                    </h3>
                  </div>
                  <div className="entry-content open-sans-font">
                    <p>{item?.preview}</p>
                  </div>
                  {item.date && (
                    <time className="post-published open-sans-font" dateTime={item.dateTime}>
                      {item.date}
                    </time>
                  )}
                </div>
              </article>
            </div>
          ))}
          {hasMoreArticles && (
            <div className="col-12 d-flex justify-content-center">
              <button type="button" className="writing-load-more" onClick={showRemainingArticles}>
                <i className="fa fa-chevron-down" aria-hidden="true"></i>
                Load more
              </button>
            </div>
          )}
          {!hasMoreArticles && (
            <div className="col-12 col-md-6 col-lg-6 col-xl-4 writing-more mb-30">{mediumLink}</div>
          )}
        </div>
      ))}

      {(isLoading || hasError || blogsData.length === 0) && mediumLink}

      <section className="writing-selected" aria-labelledby="selected-articles-title">
        <h2 id="selected-articles-title">Selected articles</h2>
        <ul>
          {selectedArticles.map(({ title, href }) => (
            <li key={href}><ExternalTextLink href={href}>{title}</ExternalTextLink></li>
          ))}
        </ul>
      </section>

      <Modal
        isOpen={isOpen}
        onRequestClose={handleClose}
        aria={{ labelledby: titleId }}
        onAfterOpen={() => titleRef.current?.focus({ preventScroll: true })}
        preventScroll
        className="custom-modal dark article-modal"
        overlayClassName="custom-overlay dark"
        overlayRef={setDialogOverlay}
        closeTimeoutMS={reducedMotion ? 0 : 300}
      >
        <div>
          <button
            type="button"
            className="close-modal"
            aria-label="Close article"
            onClick={handleClose}
          >
            <i className="fa fa-times" aria-hidden="true"></i>
          </button>
          {/* End close icon */}

          <div className="box_inner blog-post">
            {/* Article Starts */}
            <article>
              <header className="article-header">
                <h1 id={titleId} ref={titleRef} tabIndex={-1}>{singleData?.title}</h1>
                <div className="meta open-sans-font">
                  {singleData?.author && (
                    <span>
                      {singleData.author}
                    </span>
                  )}
                  {singleData?.date && (
                    <time dateTime={singleData.dateTime}>
                      {singleData.date}
                    </time>
                  )}
                  <p className="article-source">
                    <ExternalTextLink
                      className="preview-link"
                      rel="noopener noreferrer nofollow"
                      href={singleData?.link}
                    >
                      Read on Medium
                    </ExternalTextLink>
                  </p>
                </div>
              </header>
              <div
                className="blog-excerpt open-sans-font"
                ref={setExcerptRef}
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(singleData?.description) || '' }}
              />
              {singleData?.tags?.length > 0 && (
                <ul className="article-tags open-sans-font">
                  {singleData.tags.map((tag, index) => (
                    <li key={`${tag}-${index}`}>#{tag}</li>
                  ))}
                </ul>
              )}
            </article>
            {/* Article Ends */}
          </div>
        </div>
      </Modal>
    </>
  );
};

export default Blog;
