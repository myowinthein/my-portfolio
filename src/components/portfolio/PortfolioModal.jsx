import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import AwesomeSlider from '@rcaferati/react-awesome-slider';

import useBodyScrollLock from '../../hooks/useBodyScrollLock';
import useReducedMotion from '../../hooks/useReducedMotion';
import GalleryImage from './GalleryImage';
import ExternalTextLink from '../ExternalTextLink';

const FOCUSABLE = 'button, [href], input, video[controls], [tabindex]:not([tabindex="-1"])';

const DetailField = ({ iconClass, label, children }) => (
  <div>
    <dt className="detail-label">
      <i className={`${iconClass} pr-1`} aria-hidden="true"></i>{" "}{label}
    </dt>
    <dd className="ft-wt-600 detail-value">{children}</dd>
  </div>
);

const PortfolioModal = ({ modalProject, setGetModal, inline = false }) => {
  const reducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const sliderRef = useRef(null);
  const videoRefs = useRef([]);
  const videoStates = useRef([]);
  const transitionInProgress = useRef(false);
  const expandButtonRef = useRef(null);
  const playbackTimer = useRef(null);
  const isFirstPlayback = useRef(true);
  const modalContentRef = useRef(null);
  const titleRef = useRef(null);
  const closeButtonRef = useRef(null);
  const wasExpanded = useRef(false);

  const rememberVideo = useCallback((video, index) => {
    videoStates.current[index] = {
      currentTime: video.currentTime,
      paused: video.paused,
      muted: video.muted,
      volume: video.volume,
      playbackRate: video.playbackRate,
    };
  }, []);

  const restoreVideo = useCallback((index) => {
    const video = videoRefs.current[index];
    if (!video || video.readyState < 1 || transitionInProgress.current) return;

    const saved = videoStates.current[index];
    if (saved) {
      video.currentTime = saved.currentTime;
      video.muted = saved.muted;
      video.volume = saved.volume;
      video.playbackRate = saved.playbackRate;
    } else {
      video.muted = true;
    }

    if (saved?.paused || reducedMotion) return;
    video.play().catch(() => {});
    if (isFirstPlayback.current) {
      isFirstPlayback.current = false;
      // Retry after the entrance animation, while respecting a manual pause.
      playbackTimer.current = setTimeout(() => {
        if (
          !transitionInProgress.current &&
          !videoStates.current[index]?.paused &&
          videoRefs.current[index] === video
        ) {
          video.play().catch(() => {});
        }
      }, 600);
    }
  }, [reducedMotion]);

  const trackVideo = useCallback((event, index) => {
    if (!transitionInProgress.current && index === activeIndex) {
      rememberVideo(event.currentTarget, index);
    }
  }, [activeIndex, rememberVideo]);

  const slides = useMemo(() => (modalProject.media || []).map((media, index) => (
    <div key={typeof media.url === 'string' ? media.url : media.url.src}>
      {media.type === 'image' ? (
        <GalleryImage
          src={media.url}
          alt={modalProject.product}
          expanded={expanded}
          active={index === activeIndex}
          onExpand={() => setExpanded(true)}
        />
      ) : (
        <video
          ref={(element) => { videoRefs.current[index] = element; }}
          controls
          controlsList="nofullscreen"
          playsInline
          muted
          loop
          preload="metadata"
          onLoadedMetadata={() => {
            if (index === activeIndex) restoreVideo(index);
          }}
          onPlay={(event) => trackVideo(event, index)}
          onPause={(event) => trackVideo(event, index)}
        >
          <source src={media.url} type="video/mp4" />
        </video>
      )}
    </div>
  )), [modalProject, expanded, activeIndex, restoreVideo, trackVideo]);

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
    else expandButtonRef.current?.focus({ preventScroll: true });
  }, [expanded]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && document.fullscreenElement) return;
      if (e.key === 'Escape') { handleClose(); return; }
      const panningImage = e.target.closest?.('.portfolio-image-preview.is-zoomed, .portfolio-image-pan-controls');
      if (expanded && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target.tagName !== 'VIDEO' && !panningImage) {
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
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [handleClose, expanded, navigate]);

  useEffect(() => {
    if (transitioning) return;
    if (reducedMotion) {
      pauseVideos();
      return;
    }
    restoreVideo(activeIndex);
    return () => clearTimeout(playbackTimer.current);
  }, [activeIndex, transitioning, restoreVideo, reducedMotion, pauseVideos]);

  useEffect(() => pauseVideos, [pauseVideos]);

  const dialog = (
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
          aria-label={expanded ? 'Close media' : undefined}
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
                      onTransitionStart={() => {
                        const currentVideo = videoRefs.current[activeIndex];
                        if (currentVideo) rememberVideo(currentVideo, activeIndex);
                        transitionInProgress.current = true;
                        pauseVideos();
                        setTransitioning(true);
                      }}
                      onTransitionEnd={({ currentIndex }) => {
                        transitionInProgress.current = false;
                        setActiveIndex(currentIndex);
                        setTransitioning(false);
                      }}
                    >
                      {slides}
                    </AwesomeSlider>
                  </figure>
                  <div className="portfolio-gallery-controls">
                    {slides.length > 1 && <button type="button" className="portfolio-gallery-arrow portfolio-gallery-arrow--previous" aria-label="previous"
                      aria-disabled={transitioning} onClick={() => navigate(-1)}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m14 6-6 6 6 6" /></svg>
                    </button>}
                    <div className="portfolio-gallery-count" aria-live="polite" aria-atomic="true">{activeIndex + 1} / {slides.length}</div>
                    {slides.length > 1 && <button type="button" className="portfolio-gallery-arrow portfolio-gallery-arrow--next" aria-label="next"
                      aria-disabled={transitioning} onClick={() => navigate(1)}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m10 6 6 6-6 6" /></svg>
                    </button>}
                    <button
                      ref={expandButtonRef}
                      type="button"
                      className="portfolio-gallery-expand"
                      aria-label={expanded ? 'Collapse media' : 'Expand media'}
                      aria-expanded={expanded}
                      onClick={() => setExpanded((current) => !current)}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                        <path d={expanded ? 'M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6' : 'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6'} />
                      </svg>
                    </button>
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
                {modalProject.preview?.length > 0 && (
                  <div className="portfolio-preview-row open-sans-font">
                    <div className="detail-label">
                      <i className="fa-solid fa-link pr-1" aria-hidden="true"></i>{" "}Preview
                    </div>
                    <nav className="portfolio-preview-links" aria-label="Preview">
                      {modalProject.preview.map((preview) => (
                        <ExternalTextLink
                          key={preview.url}
                          className="preview-link"
                          rel="noopener noreferrer nofollow"
                          href={preview.url}
                        >
                          {preview.platform}
                        </ExternalTextLink>
                      ))}
                    </nav>
                  </div>
                )}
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
    </div>
  );
  return inline ? dialog : createPortal(dialog, document.body);
};

export default PortfolioModal;
