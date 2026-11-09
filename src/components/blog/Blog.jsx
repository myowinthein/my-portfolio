import React, { useEffect, useId, useRef } from "react";
import Modal from "react-modal";
import cancelImg from "../../../public/assets/img/cancel.svg";
import { mediumURL } from "../../config";
import useData from "../../hooks/useData";
import useBodyScrollLock from "../../hooks/useBodyScrollLock";
import useExpandableList from "../../hooks/useExpandableList";
import Image from "next/image";
import { sanitizeHtml } from "../../../utils/sanitizeHtml";


const stripTrackingImages = (node) => {
  if (!node) return;
  node.querySelectorAll('img').forEach(img => {
    const remove = () => (img.closest('figure') || img).remove();
    if (img.src.includes('medium.com/_/stat')) { remove(); return; }
    if (img.complete && img.naturalWidth === 0) { remove(); return; }
    img.addEventListener('error', remove, { once: true });
  });
};

const Blog = () => {
  const { singleData, isOpen, setIsOpen, blogsData, isLoading, hasError, retryBlogs, handleBlogsData } = useData();
  const { visible: visibleArticles, showAll, toggle: showRemainingArticles } = useExpandableList(blogsData, 6);
  const firstAdditionalArticleRef = useRef(null);
  const excerptRef = useRef(null);
  const titleRef = useRef(null);
  const titleId = useId();
  const handleClose = () => setIsOpen(false);

  useBodyScrollLock(isOpen);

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
    if (isOpen) stripTrackingImages(node);
  };

  useEffect(() => {
    if (!isOpen || !excerptRef.current) return;
    stripTrackingImages(excerptRef.current);
  }, [isOpen, singleData]);
  const hasMoreArticles = visibleArticles.length < blogsData.length;
  const mediumLink = (
    <p className="writing-footer">
      Explore more posts on&nbsp;
      <a
        className="preview-link"
        target="_blank"
        rel="noopener noreferrer nofollow"
        href={mediumURL}
      >
        Medium<i className="fa fa-external-link-alt" aria-hidden="true"></i>
      </a>
      .
    </p>
  );

  return (
    <>
      {isLoading ? (
        <div className="blog-loading" role="status">
          <span className="blog-spinner" aria-hidden="true"></span>
          <span>Loading articles...</span>
        </div>
      ) : hasError ? (
        <div className="writing-state">
          <p role="alert">Unable to load articles. Please try again.</p>
          <button type="button" className="writing-retry" onClick={retryBlogs}>Try again</button>
        </div>
      ) : blogsData.length === 0 ? (
        <p className="writing-state" role="status">No articles available.</p>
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
                      <button
                        type="button"
                        className="post-open"
                        ref={index === 6 ? firstAdditionalArticleRef : null}
                        aria-haspopup="dialog"
                        onClick={(event) => {
                          event.currentTarget.focus({ preventScroll: true });
                          handleBlogsData(item.id);
                        }}
                      >
                        {item.title}
                      </button>
                    </h3>
                  </div>
                  <div className="entry-content open-sans-font">
                    <p>{item?.preview}</p>
                  </div>
                  {item.date && (
                    <time className="post-published open-sans-font" dateTime={item.dateTime}>
                      <i className="fa fa-calendar" aria-hidden="true"></i>{" "}
                      {item.date}
                    </time>
                  )}
                </div>
              </article>
            </div>
          ))}
          {hasMoreArticles && (
            <div className="col-12 justify-content-center">
              <button type="button" className="writing-load-more" onClick={showRemainingArticles}>
                Load more
              </button>
            </div>
          )}
          {!hasMoreArticles && (
            <div className="col-12 writing-more mb-30">{mediumLink}</div>
          )}
        </div>
      )}

      {(isLoading || hasError || blogsData.length === 0) && mediumLink}

      <Modal
        isOpen={isOpen}
        onRequestClose={handleClose}
        aria={{ labelledby: titleId }}
        onAfterOpen={() => titleRef.current?.focus({ preventScroll: true })}
        preventScroll
        className="custom-modal dark article-modal"
        overlayClassName="custom-overlay dark"
        closeTimeoutMS={300}
      >
        <div>
          <button
            type="button"
            className="close-modal"
            aria-label="Close article"
            onClick={handleClose}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cancelImg.src} alt="" aria-hidden="true" />
          </button>
          {/* End close icon */}

          <div className="box_inner blog-post">
            {/* Article Starts */}
            <article>
              <header className="article-header">
                <h1 id={titleId} ref={titleRef} tabIndex={-1}>{singleData?.title}</h1>
                <div className="article-byline">
                  <div className="meta open-sans-font">
                    {singleData?.author && (
                      <span>
                        <i className="fa fa-user" aria-hidden="true"></i>{" "}
                        {singleData.author}
                      </span>
                    )}
                    {singleData?.date && (
                      <time dateTime={singleData.dateTime}>
                        <i className="fa fa-calendar" aria-hidden="true"></i>{" "}
                        {singleData.date}
                      </time>
                    )}
                  </div>
                  <p className="article-source">
                    <a
                      className="preview-link"
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      href={singleData?.link}
                    >
                      Read on Medium<i className="fa fa-external-link-alt" aria-hidden="true"></i>
                    </a>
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
                    <li key={`${tag}-${index}`}>{tag}</li>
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
