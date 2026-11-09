import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import AwesomeSlider from '@rcaferati/react-awesome-slider';

import useBodyScrollLock from '../../hooks/useBodyScrollLock';
import GalleryImage from './GalleryImage';

const FOCUSABLE = 'button, [href], input, video[controls], [tabindex]:not([tabindex="-1"])';

const DetailField = ({ iconClass, label, children }) => (
  <div>
    <dt className="detail-label">
      <i className={`${iconClass} pr-1`} aria-hidden="true"></i>{" "}{label}
    </dt>
    <dd className="ft-wt-600 detail-value">{children}</dd>
  </div>
);

const PortfolioModal = ({ modalProject, setGetModal }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const sliderRef = useRef(null);
  const videoRefs = useRef([]);
  const imageRefs = useRef([]);
  const previousSlideRef = useRef(null);
  const playbackTimer = useRef(null);
  const isFirstPlayback = useRef(true);
  const modalContentRef = useRef(null);
  const titleRef = useRef(null);
  const closeButtonRef = useRef(null);
  const imageTriggerRef = useRef(null);
  const wasExpanded = useRef(false);

  const slides = useMemo(() => (modalProject.media || []).map((media, index) => (
    <div key={typeof media.url === 'string' ? media.url : media.url.src}>
      {media.type === 'image' ? (
        <GalleryImage
          src={media.url}
          alt={modalProject.product}
          expanded={expanded}
          active={index === activeIndex}
          buttonRef={(element) => { imageRefs.current[index] = element; }}
          onExpand={(event) => {
            imageTriggerRef.current = event.currentTarget;
            setExpanded(true);
          }}
        />
      ) : (
        <video
          ref={(element) => { videoRefs.current[index] = element; }}
          controls
          autoPlay={index === activeIndex && !transitioning}
          playsInline
          muted
          loop
          preload="metadata"
        >
          <source src={media.url} type="video/mp4" />
        </video>
      )}
    </div>
  )), [modalProject, expanded, activeIndex, transitioning]);

  useBodyScrollLock();
  const handleClose = useCallback(() => {
    if (expanded) setExpanded(false);
    else setGetModal(false);
  }, [expanded, setGetModal]);

  const pauseVideos = useCallback(() => {
    clearTimeout(playbackTimer.current);
    videoRefs.current.forEach((video) => {
      if (!video) return;
      video.pause();
      video.currentTime = 0;
    });
  }, []);

  const navigate = useCallback((direction) => {
    if (transitioning || slides.length < 2) return;
    const index = (activeIndex + direction + slides.length) % slides.length;
    sliderRef.current?.goTo({ index, direction: direction > 0 });
  }, [activeIndex, slides.length, transitioning]);

  useEffect(() => {
    const previousFocus = document.activeElement;
    titleRef.current?.focus({ preventScroll: true });
    return () => {
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (wasExpanded.current === expanded) return;
    wasExpanded.current = expanded;
    if (expanded) closeButtonRef.current?.focus();
    else if (imageTriggerRef.current) {
      const target = imageRefs.current[activeIndex] || previousSlideRef.current || titleRef.current;
      target?.focus({ preventScroll: true });
      imageTriggerRef.current = null;
    }
  }, [expanded, activeIndex]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && document.fullscreenElement) return;
      if (e.key === 'Escape') { handleClose(); return; }
      if (expanded && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target.tagName !== 'VIDEO') {
        e.preventDefault();
        navigate(e.key === 'ArrowRight' ? 1 : -1);
        return;
      }
      if (e.key !== 'Tab') return;
      const modal = modalContentRef.current;
      const els = [...modal.querySelectorAll(FOCUSABLE)].filter((element) =>
        !element.disabled && !element.closest('[hidden]') && getComputedStyle(element).visibility !== 'hidden',
      );
      const first = els[0];
      const last = els[els.length - 1];
      if (!first) return;
      if (e.shiftKey ? document.activeElement === first : document.activeElement === last) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [handleClose, expanded, navigate]);

  useEffect(() => {
    if (transitioning) return;
    const video = videoRefs.current[activeIndex];
    if (!video) return;

    video.muted = true;
    video.play().catch(() => {});
    if (isFirstPlayback.current) {
      isFirstPlayback.current = false;
      // Retry once after the slider entrance settles for iOS Safari.
      playbackTimer.current = setTimeout(() => video.play().catch(() => {}), 600);
    }
    return () => clearTimeout(playbackTimer.current);
  }, [activeIndex, transitioning]);

  useEffect(() => pauseVideos, [pauseVideos]);

  return createPortal(
    <div
      className={`modal_portfolio${expanded ? ' modal_portfolio--image-expanded' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={expanded ? undefined : 'portfolio-modal-title'}
      aria-label={expanded ? modalProject.product : undefined}
    >
      <div
        className="modal__outside"
        role="button"
        tabIndex={0}
        aria-label="Close modal"
        onClick={handleClose}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleClose(); }}
      ></div>

      <div className="modal__content" ref={modalContentRef}>
        <button
          ref={closeButtonRef}
          className="close-modal"
          aria-label={expanded ? 'Close image' : undefined}
          onClick={handleClose}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            role="img"
            aria-label="close icon"
            focusable="false"
          >
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
        <header className="portfolio-modal-header" hidden={expanded}>
          <h2 id="portfolio-modal-title" className="heading" tabIndex={-1} ref={titleRef}>{modalProject.product}</h2>
          <nav className="portfolio-header-preview open-sans-font" aria-label="Preview">
            {modalProject.preview?.length ? (
              modalProject.preview.map((preview) => (
                <a
                  key={preview.url}
                  className="preview-link"
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  href={preview.url}
                >
                  <span className="preview-link-label">{preview.platform}</span>
                  <i className="fa fa-arrow-up-right-from-square" aria-hidden="true"></i>
                </a>
              ))
            ) : (
              "N/A"
            )}
          </nav>
        </header>
        <div className="modal__body">
          <div className="portfolio-dialog-layout">
            <div className="portfolio-visuals">
              {slides.length > 0 && (
                <div className="portfolio-gallery">
                  <figure className="modal__img">
                    <AwesomeSlider
                      ref={sliderRef}
                      fillParent
                      bullets={false}
                      buttons={false}
                      onTransitionStart={() => { pauseVideos(); setTransitioning(true); }}
                      onTransitionEnd={({ currentIndex }) => { setActiveIndex(currentIndex); setTransitioning(false); }}
                    >
                      {slides}
                    </AwesomeSlider>
                  </figure>
                  <div className="portfolio-gallery-controls">
                    {slides.length > 1 && <button type="button" ref={previousSlideRef} className="portfolio-gallery-arrow" aria-label="previous"
                      aria-disabled={transitioning} onClick={() => navigate(-1)}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m14 6-6 6 6 6" /></svg>
                    </button>}
                    <div className="portfolio-gallery-count" aria-live="polite" aria-atomic="true">{activeIndex + 1} / {slides.length}</div>
                    {slides.length > 1 && <button type="button" className="portfolio-gallery-arrow" aria-label="next"
                      aria-disabled={transitioning} onClick={() => navigate(1)}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m10 6 6 6-6 6" /></svg>
                    </button>}
                  </div>
                </div>
              )}

              <div className="modal__details" hidden={expanded}>
                <dl className="portfolio-details-grid open-sans-font">
                  <DetailField iconClass="fa-solid fa-user" label="Role">
                    {modalProject.role}
                  </DetailField>
                  <DetailField iconClass="fa-solid fa-building" label="Company">
                    {modalProject.company}
                  </DetailField>
                  <DetailField iconClass="fa-solid fa-layer-group" label="Type">
                    {modalProject.productType || "N/A"}
                  </DetailField>
                  <DetailField iconClass="fa-solid fa-briefcase" label="Industry">
                    {modalProject.industry || "N/A"}
                  </DetailField>
                </dl>
              </div>
            </div>

            <div className="portfolio-story" hidden={expanded}>
              {modalProject.description[0] && (
                <section className="modal__description portfolio-context" aria-labelledby="portfolio-overview-title">
                  <h3 id="portfolio-overview-title">Overview</h3>
                  <p>{modalProject.description[0]}</p>
                </section>
              )}

              {modalProject.description.length > 1 && (
                <section className="modal__description portfolio-contribution" aria-labelledby="portfolio-contribution-title">
                  <h3 id="portfolio-contribution-title">My contribution</h3>
                  {modalProject.description.slice(1).map((text, index) => (
                    <p key={index}>{text}</p>
                  ))}
                </section>
              )}
            </div>
          </div>
        </div>{/* end modal__body */}
      </div>
    </div>,
    document.body
  );
};

export default PortfolioModal;
