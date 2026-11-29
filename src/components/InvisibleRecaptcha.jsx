import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Script from "next/script";
import { recaptchaSiteKey } from "../config";

const LOAD_ERROR = "Couldn’t load verification. You can email me directly.";
const VERIFY_ERROR = "Couldn’t verify your request. Select Send Message to try again.";

const InvisibleRecaptcha = forwardRef(function InvisibleRecaptcha(_, ref) {
  const [isMounted, setIsMounted] = useState(false);
  const mounted = useRef(false);
  const container = useRef(null);
  const widget = useRef(null);
  const pending = useRef(null);
  const loadTimer = useRef(null);
  const verifyTimer = useRef(null);
  const loadFailed = useRef(false);

  const reset = useCallback(() => {
    try {
      if (widget.current !== null) window.grecaptcha?.reset(widget.current);
    } catch {
      // A removed widget must not prevent cancellation or form recovery.
    }
  }, []);

  const finish = useCallback((error, token) => {
    const request = pending.current;
    if (!request) return;
    pending.current = null;
    clearTimeout(verifyTimer.current);
    if (error) request.reject(error);
    else if (typeof token === "string" && token.trim()) request.resolve(token);
    else request.reject(new Error(VERIFY_ERROR));
  }, []);

  const cancel = useCallback(() => {
    const error = new Error(VERIFY_ERROR);
    error.name = "AbortError";
    finish(error);
    reset();
  }, [finish, reset]);

  const initialize = useCallback(() => {
    if (!mounted.current || !container.current || !window.grecaptcha?.ready) return;
    window.grecaptcha.ready(() => {
      if (!mounted.current || !container.current) return;
      try {
        if (widget.current === null) {
          widget.current = window.grecaptcha.render(container.current, {
            sitekey: recaptchaSiteKey,
            size: "invisible",
            badge: "bottomright",
            callback: (token) => {
              if (!pending.current) return;
              // A cancelled challenge can finish after a newer attempt starts.
              if (token && window.grecaptcha.getResponse(widget.current) !== token) return;
              finish(null, token);
            },
            "error-callback": () => finish(new Error(VERIFY_ERROR)),
            "expired-callback": () => finish(new Error("Verification expired. Select Send Message to try again.")),
          });
        }
        loadFailed.current = false;
        clearTimeout(loadTimer.current);
      } catch {
        loadFailed.current = true;
        clearTimeout(loadTimer.current);
        finish(new Error(LOAD_ERROR));
      }
    });
  }, [finish]);

  const attachContainer = useCallback((element) => {
    container.current = element;
    if (element) initialize();
  }, [initialize]);

  useEffect(() => {
    mounted.current = true;
    setIsMounted(true);
    loadTimer.current = setTimeout(() => {
      loadFailed.current = true;
      finish(new Error(LOAD_ERROR));
    }, 15000);
    initialize();
    return () => {
      mounted.current = false;
      clearTimeout(loadTimer.current);
      cancel();
    };
  }, [cancel, finish, initialize]);

  useImperativeHandle(ref, () => ({
    execute() {
      if (loadFailed.current) return Promise.reject(new Error(LOAD_ERROR));
      if (widget.current === null || !window.grecaptcha) {
        return Promise.reject(new Error("reCAPTCHA is still loading. Please try again."));
      }
      if (pending.current) return Promise.reject(new Error(VERIFY_ERROR));

      return new Promise((resolve, reject) => {
        pending.current = { resolve, reject };
        verifyTimer.current = setTimeout(() => {
          finish(new Error("Verification timed out. Please try again."));
          reset();
        }, 120000);
        try {
          reset();
          window.grecaptcha.execute(widget.current);
        } catch {
          finish(new Error(VERIFY_ERROR));
          reset();
        }
      });
    },
    cancel,
    reset,
  }), [cancel, finish, reset]);

  return (
    <>
      <Script
        id="contact-recaptcha"
        src="https://www.google.com/recaptcha/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={initialize}
        onError={() => {
          loadFailed.current = true;
          clearTimeout(loadTimer.current);
          finish(new Error(LOAD_ERROR));
        }}
      />
      {isMounted && createPortal(<div ref={attachContainer} />, document.body)}
    </>
  );
});

export default InvisibleRecaptcha;
