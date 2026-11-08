import Image from 'next/image';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import AwesomeSlider from '@rcaferati/react-awesome-slider';

import CloseImg from "../../../public/assets/img/cancel.svg";
import useBodyScrollLock from '../../hooks/useBodyScrollLock';

const FOCUSABLE = 'button, [href], input, [tabindex]:not([tabindex="-1"])';

const DetailField = ({ iconClass, label, children }) => (
  <div>
    <dt className="detail-label">
      <i className={`${iconClass} pr-1`} aria-hidden="true"></i>{" "}{label}
    </dt>
    <dd className="ft-wt-600 detail-value">{children}</dd>
  </div>
);

const PortfolioModal = ({ modalCategory, modalProject, setGetModal }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [enlargedImage, setEnlargedImage] = useState(null);
  const videoRefs = useRef([]);
  const isFirstPlayback = useRef(true);
  const modalContentRef = useRef(null);
  const titleRef = useRef(null);
  const closeButtonRef = useRef(null);
  const imageTriggerRef = useRef(null);

  const slides = useMemo(() => (modalProject.media || []).map((media, index) => (
    <div key={typeof media.url === 'string' ? media.url : media.url.src}>
      {media.type === 'image' ? (
        <button
          type="button"
          className="portfolio-image-preview"
          aria-label="Enlarge image"
          onClick={(event) => {
            imageTriggerRef.current = event.currentTarget;
            setEnlargedImage(media.url);
          }}
        >
          <Image src={media.url} alt={modalProject.product} sizes="(max-width: 576px) 100vw, 700px" />
          <i className="fa fa-expand portfolio-image-enlarge" aria-hidden="true"></i>
        </button>
      ) : (
        <video
          ref={(element) => { videoRefs.current[index] = element; }}
          controls
          autoPlay={index === 0}
          playsInline
          muted
          loop
          preload="metadata"
        >
          <source src={media.url} type="video/mp4" />
        </video>
      )}
    </div>
  )), [modalProject]);

  useBodyScrollLock();
  const handleClose = useCallback(() => {
    if (enlargedImage) setEnlargedImage(null);
    else setGetModal(false);
  }, [enlargedImage, setGetModal]);

  useEffect(() => {
    const previousFocus = document.activeElement;
    titleRef.current?.focus({ preventScroll: true });
    return () => {
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (enlargedImage) closeButtonRef.current?.focus();
    else imageTriggerRef.current?.focus({ preventScroll: true });
  }, [enlargedImage]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && document.fullscreenElement) return;
      if (e.key === 'Escape') { handleClose(); return; }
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
  }, [handleClose]);

  useEffect(() => {
    videoRefs.current.forEach((video, i) => {
      if (!video) return;
      if (i !== activeIndex) {
        video.pause();
        video.currentTime = 0;
      }
    });

    const video = videoRefs.current[activeIndex];
    if (!video) return;

    video.play().catch(() => {});
    if (isFirstPlayback.current) {
      isFirstPlayback.current = false;
      // Retry once after the slider entrance settles for iOS Safari.
      const timer = setTimeout(() => video.play().catch(() => {}), 600);
      return () => clearTimeout(timer);
    }
  }, [activeIndex]);

  return createPortal(
    <div
      className={`modal_portfolio${enlargedImage ? ' modal_portfolio--image-expanded' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="portfolio-modal-title"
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
          aria-label={enlargedImage ? 'Close image' : undefined}
          onClick={handleClose}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={CloseImg.src} alt="close icon" />
        </button>
        <header className="portfolio-modal-header" hidden={Boolean(enlargedImage)}>
          <h2 id="portfolio-modal-title" className="heading" tabIndex={-1} ref={titleRef}>{modalProject.product}</h2>
        </header>
        <div className="modal__body" hidden={Boolean(enlargedImage)}>
        <div>

          {modalProject.description[0] && (
            <p className="modal__description portfolio-context">{modalProject.description[0]}</p>
          )}

          {slides.length > 0 && (
            <div className="portfolio-gallery">
              <figure className="modal__img">
                <AwesomeSlider
                  fillParent
                  bullets={false}
                  buttons={slides.length > 1}
                  onTransitionEnd={({ currentIndex }) => setActiveIndex(currentIndex)}
                >
                  {slides}
                </AwesomeSlider>
              </figure>
              <div className="portfolio-gallery-count" aria-live="polite">{activeIndex + 1} / {slides.length}</div>
            </div>
          )}

          {modalProject.description.length > 1 && (
            <section className="modal__description portfolio-contribution" aria-labelledby="portfolio-contribution-title">
              <h3 id="portfolio-contribution-title">My contribution</h3>
              {modalProject.description.slice(1).map((text, index) => (
                <p key={index}>{text}</p>
              ))}
            </section>
          )}

          <div className="modal__details">
            <dl className="portfolio-details-grid open-sans-font">
              <DetailField iconClass="fa-solid fa-user" label="Role">
                {modalProject.role}
              </DetailField>
              <DetailField iconClass="fa-solid fa-building" label="Company">
                {modalProject.company}
              </DetailField>
              <DetailField iconClass="fa-solid fa-briefcase" label="Industry">
                {modalProject.industry || "N/A"}
              </DetailField>
              <DetailField iconClass="fa-solid fa-layer-group" label="Type">
                {modalProject.productType || "N/A"}
              </DetailField>
              <DetailField iconClass="fa-solid fa-sitemap" label="Category">
                {modalCategory}
              </DetailField>
              <DetailField iconClass="fa fa-arrow-up-right-from-square" label="Preview">
                {modalProject.preview?.length ? (
                  modalProject.preview.map((preview, i, origin) => (
                    <span key={preview.url}>
                      <a
                        className="preview-link"
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        href={preview.url}
                      >
                        {preview.platform}
                      </a>
                      {i !== origin.length - 1 && " · "}
                    </span>
                  ))
                ) : (
                  "N/A"
                )}
              </DetailField>
            </dl>
          </div>

        </div>
        </div>{/* end modal__body */}
        {enlargedImage && (
          <div className="portfolio-image-expanded">
            <Image src={enlargedImage} alt={modalProject.product} fill sizes="100vw" />
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

export default PortfolioModal;
