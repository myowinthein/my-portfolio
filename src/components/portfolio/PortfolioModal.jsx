import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import AwesomeSlider from '@rcaferati/react-awesome-slider';

import useBodyScrollLock from '../../hooks/useBodyScrollLock';
import useReducedMotion from '../../hooks/useReducedMotion';
import GalleryImage from './GalleryImage';
import ExternalTextLink from '../ExternalTextLink';
import { getProjectVideoPoster, prepareProjectMedia } from './projectMedia';

const FOCUSABLE = 'button, [href], input, video[controls], [tabindex]:not([tabindex="-1"])';

const DetailField = ({ iconClass, label, className, children }) => (
  <div className={className}>
    <dt className="detail-label">
      <i className={`${iconClass} pr-1`} aria-hidden="true"></i>{" "}{label}
    </dt>
    <dd className="ft-wt-600 detail-value">{children}</dd>
  </div>
);

const ProjectContent = ({ modalProject, previousProject, nextProject, expanded, setExpanded, handleClose, modalContentRef, onProjectClick, pending, titleTag: Title }) => {
  const SectionTitle = Title === 'h1' ? 'h2' : 'h3';
  const reducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [transitioning, setTransitioning] = useState(false);
  const sliderRef = useRef(null);
  const videoRefs = useRef([]);
  const videoStates = useRef([]);
  const transitionInProgress = useRef(false);
  const slideRequestPending = useRef(false);
  const queuedArrowDirection = useRef(0);
  const mediaFrameRef = useRef(null);
  const nextMediaButtonRef = useRef(null);
  const expandButtonRef = useRef(null);
  const playbackTimer = useRef(null);
  const isFirstPlayback = useRef(true);
  const mountedVideos = useRef(new Set());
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
          alt={media.alt || modalProject.product}
          expanded={expanded}
          active={index === activeIndex}
          priority={index === 0}
          onExpand={() => setExpanded(true)}
        />
      ) : (
        <video
          ref={(element) => {
            videoRefs.current[index] = element;
            if (element) mountedVideos.current.add(element);
          }}
          controls
          controlsList="nofullscreen"
          playsInline
          muted
          loop
          preload="metadata"
          poster={getProjectVideoPoster(modalProject.banner)}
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
  )), [modalProject, expanded, activeIndex, restoreVideo, trackVideo, setExpanded]);

  const pauseVideos = useCallback(() => {
    clearTimeout(playbackTimer.current);
    videoRefs.current.forEach((video) => {
      if (!video) return;
      video.pause();
    });
  }, []);

  const navigate = useCallback((direction, queueWhenBusy = false) => {
    const slider = sliderRef.current;
    if (!slider || slides.length < 2) return;
    if (slideRequestPending.current || transitionInProgress.current) {
      if (queueWhenBusy) queuedArrowDirection.current = direction;
      return;
    }
    queuedArrowDirection.current = 0;
    slideRequestPending.current = true;
    const index = (activeIndex + direction + slides.length) % slides.length;
    slider.goTo({ index, direction: direction > 0 });
  }, [activeIndex, slides.length]);

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
    modalContentRef.current.querySelector('.modal__body').scrollTop = 0;
  }, [modalContentRef]);

  useEffect(() => {
    if (wasExpanded.current === expanded) return;
    wasExpanded.current = expanded;
    queuedArrowDirection.current = 0;
    if (expanded) closeButtonRef.current?.focus();
    else expandButtonRef.current?.focus({ preventScroll: true });
  }, [expanded]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && document.fullscreenElement) return;
      if (e.key === 'Escape') { handleClose(); return; }
      const modal = modalContentRef.current;
      if (!modal) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        if (slides.length < 2 || !modal.contains(e.target) || e.defaultPrevented ||
          e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        const panningImage = e.target.closest?.('.portfolio-image-preview.is-zoomed, .portfolio-image-pan-controls');
        const ownsArrows = e.target.closest?.('video, input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="slider"], [role="spinbutton"], [role="combobox"]');
        if (ownsArrows || panningImage) return;
        e.preventDefault();
        navigate(e.key === 'ArrowRight' ? 1 : -1, !e.repeat);
        return;
      }
      if (e.key !== 'Tab') return;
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
  }, [handleClose, navigate, modalContentRef, slides.length]);

  useEffect(() => {
    // Wait for the slider to release its transition and React to commit the new index.
    if (!transitioning && queuedArrowDirection.current) navigate(queuedArrowDirection.current);
  }, [navigate, transitioning]);

  useEffect(() => {
    if (transitioning) return;
    if (reducedMotion) {
      pauseVideos();
      return;
    }
    restoreVideo(activeIndex);
    return () => clearTimeout(playbackTimer.current);
  }, [activeIndex, transitioning, restoreVideo, reducedMotion, pauseVideos]);

  useEffect(() => {
    const videos = mountedVideos.current;
    return () => {
      clearTimeout(playbackTimer.current);
      videos.forEach(video => video.pause());
    };
  }, []);

  return (
    <>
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
          <div className="portfolio-title-group">
            <Title id="portfolio-modal-title" className="heading" tabIndex={-1} ref={titleRef}>{modalProject.product}</Title>
            {(previousProject || nextProject) && (
              <div className="portfolio-project-navigation">
                {previousProject && (
                  <Link href={`/work/${previousProject.slug}`} replace scroll={false} prefetch={false}
                    className="portfolio-project-link portfolio-project-link--previous"
                    onClick={(event) => onProjectClick(event, previousProject)}
                    aria-disabled={pending}
                    aria-label={`Previous project ${previousProject.project.product}`}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      <path d="m14 6-6 6 6 6" />
                    </svg>
                    <span className="portfolio-project-name open-sans-font" aria-hidden="true">{previousProject.project.product}</span>
                  </Link>
                )}
                {nextProject && (
                  <Link href={`/work/${nextProject.slug}`} replace scroll={false} prefetch={false}
                    className="portfolio-project-link portfolio-project-link--next"
                    onClick={(event) => onProjectClick(event, nextProject)}
                    aria-disabled={pending}
                    aria-label={`Next project ${nextProject.project.product}`}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      <path d="m10 6 6 6-6 6" />
                    </svg>
                    <span className="portfolio-project-name open-sans-font" aria-hidden="true">{nextProject.project.product}</span>
                  </Link>
                )}
              </div>
            )}
          </div>
          {modalProject.preview?.length > 0 && (
            <nav className="portfolio-preview-links open-sans-font" aria-label="Preview">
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
          )}
        </header>
        <div className="modal__body">
          <div className="portfolio-dialog-layout">
            <div className="portfolio-visuals">
              {slides.length > 0 && (
                <div className="portfolio-gallery">
                  <figure className="modal__img" ref={mediaFrameRef}>
                    <AwesomeSlider
                      ref={sliderRef}
                      animation="scaleOutAnimation"
                      fillParent
                      bullets={false}
                      buttons={false}
                      onTransitionStart={() => {
                        // The outgoing slide can unmount while one of its controls has focus.
                        if (mediaFrameRef.current?.contains(document.activeElement)) {
                          nextMediaButtonRef.current?.focus({ preventScroll: true });
                        }
                        const currentVideo = videoRefs.current[activeIndex];
                        if (currentVideo) rememberVideo(currentVideo, activeIndex);
                        transitionInProgress.current = true;
                        pauseVideos();
                        setTransitioning(true);
                      }}
                      onTransitionEnd={({ currentIndex }) => {
                        slideRequestPending.current = false;
                        transitionInProgress.current = false;
                        setActiveIndex(currentIndex);
                        setTransitioning(false);
                      }}
                      onTransitionReject={() => { slideRequestPending.current = false; }}
                    >
                      {slides}
                    </AwesomeSlider>
                  </figure>
                  <div className="portfolio-gallery-controls">
                    {slides.length > 1 && <button type="button" className="portfolio-gallery-arrow portfolio-gallery-arrow--previous" aria-label="previous"
                      aria-keyshortcuts="ArrowLeft" aria-disabled={transitioning} onClick={() => navigate(-1)}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m14 6-6 6 6 6" /></svg>
                    </button>}
                    <div className="portfolio-gallery-count" aria-live="polite" aria-atomic="true">{activeIndex + 1} / {slides.length}</div>
                    {slides.length > 1 && <button ref={nextMediaButtonRef} type="button" className="portfolio-gallery-arrow portfolio-gallery-arrow--next" aria-label="next"
                      aria-keyshortcuts="ArrowRight" aria-disabled={transitioning} onClick={() => navigate(1)}>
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
                  {modalProject.technologies?.length > 0 && (
                    <DetailField iconClass="fa-solid fa-code" label="Technology" className="portfolio-technology-field">
                      <ul className="portfolio-technology-tags">
                        {modalProject.technologies.map((technology) => (
                          <li key={technology}>{technology}</li>
                        ))}
                      </ul>
                    </DetailField>
                  )}
                </dl>
              </div>
            </div>

            <div className="portfolio-story" hidden={expanded}>
              {modalProject.description[0] && (
                <section className="modal__description portfolio-context" aria-labelledby="portfolio-overview-title">
                  <SectionTitle id="portfolio-overview-title">Overview</SectionTitle>
                  <p>{modalProject.description[0]}</p>
                </section>
              )}

              {modalProject.description.length > 1 && (
                <section className="modal__description portfolio-contribution" aria-labelledby="portfolio-contribution-title">
                  <SectionTitle id="portfolio-contribution-title">My contribution</SectionTitle>
                  {modalProject.description.slice(1).map((text, index) => (
                    <p key={index}>{text}</p>
                  ))}
                </section>
              )}
            </div>
          </div>

        </div>{/* end modal__body */}
    </>
  );
};

const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const PortfolioModal = ({ modalProject, setGetModal, previousProject, nextProject, onProjectNavigate, inline = false }) => {
  const reducedMotion = useReducedMotion();
  const [expanded, setExpanded] = useState(false);
  const [pending, setPending] = useState(false);
  const modalContentRef = useRef(null);
  const originalFocus = useRef(typeof document === 'undefined' ? null : document.activeElement);
  const navigation = useRef(null);
  const animations = useRef([]);
  const previousFrame = useRef(null);
  useBodyScrollLock();

  const cancelAnimations = useCallback(() => {
    animations.current.forEach(animation => animation.cancel());
    animations.current = [];
  }, []);

  const handleClose = useCallback(() => {
    if (expanded) setExpanded(false);
    else {
      navigation.current = null;
      cancelAnimations();
      setPending(false);
      setGetModal(false);
    }
  }, [expanded, setGetModal, cancelAnimations]);

  useEffect(() => () => {
    navigation.current = null;
    cancelAnimations();
    if (originalFocus.current?.isConnected) originalFocus.current.focus({ preventScroll: true });
  }, [cancelAnimations]);

  useBrowserLayoutEffect(() => {
    const frame = modalContentRef.current;
    cancelAnimations();
    const height = frame.getBoundingClientRect().height;
    if (!previousFrame.current || previousFrame.current.project === modalProject) {
      previousFrame.current = { project: modalProject, height };
      return cancelAnimations;
    }
    if (!reducedMotion && frame.animate) {
      if (previousFrame.current.height !== height) {
        animations.current.push(frame.animate([
          { height: `${previousFrame.current.height}px` }, { height: `${height}px` },
        ], { duration: 180, easing: 'ease-out' }));
      }
      frame.querySelectorAll('.portfolio-modal-header, .modal__body').forEach(element => {
        animations.current.push(element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' }));
      });
    }
    setExpanded(false);
    previousFrame.current = { project: modalProject, height };
    const transition = {};
    navigation.current = transition;
    const finish = () => {
      if (navigation.current !== transition) return;
      navigation.current = null;
      setPending(false);
    };
    if (animations.current.length) {
      setPending(true);
      void Promise.all(animations.current.map(animation => animation.finished.catch(() => {}))).then(finish);
    } else finish();
    return cancelAnimations;
  }, [modalProject, reducedMotion, expanded, cancelAnimations]);

  const onProjectClick = async (event, entry) => {
    if (!onProjectNavigate || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (navigation.current) return;
    const request = {};
    navigation.current = request;
    setPending(true);
    try {
      await prepareProjectMedia(entry.project);
      if (navigation.current !== request) return;
      const frame = modalContentRef.current;
      previousFrame.current.height = frame.getBoundingClientRect().height;
      await onProjectNavigate(entry);
    } catch {
      // A cancelled or failed route leaves the current project usable.
    } finally {
      if (navigation.current === request) {
        navigation.current = null;
        cancelAnimations();
        setPending(false);
      }
    }
  };

  const dialog = (
    <div className={`modal_portfolio${expanded ? ' modal_portfolio--image-expanded' : ''}`}
      role="dialog" aria-modal="true" aria-labelledby={expanded ? undefined : 'portfolio-modal-title'}
      aria-label={expanded ? modalProject.product : undefined} aria-busy={pending}>
      <div className="modal__outside" role="button" tabIndex={0} aria-label="Close modal"
        onClick={handleClose} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') handleClose(); }} />
      <div className="modal__content" ref={modalContentRef}>
        <ProjectContent key={modalProject.slug || modalProject.product} modalProject={modalProject}
          titleTag={inline ? 'h1' : 'h2'}
          previousProject={previousProject} nextProject={nextProject} expanded={expanded} setExpanded={setExpanded}
          handleClose={handleClose} modalContentRef={modalContentRef} onProjectClick={onProjectClick} pending={pending} />
      </div>
    </div>
  );
  return inline ? dialog : createPortal(dialog, document.body);
};

export default PortfolioModal;
