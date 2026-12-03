import React, { useEffect, useRef, useState } from "react";
import ExternalTextLink from "./ExternalTextLink";
import emailjs from "@emailjs/browser";
import InvisibleRecaptcha from "./InvisibleRecaptcha";
import CharacterCount from "./CharacterCount";
import { emailjsServiceId, emailjsTemplateId, emailjsPublicKey, recaptchaSiteKey } from "../config";

const FIELD_LIMITS = { name: 100, email: 254, subject: 200, message: 5000 };
const COOLDOWN_KEY = "contact-retry-at";

const Contact = () => {
  const form = useRef(null);
  const recaptcha = useRef(null);
  const submitting = useRef(false);
  const mounted = useRef(false);
  const cooldownTimer = useRef(null);
  const retryAt = useRef(0);
  const submitButton = useRef(null);
  const cancelButton = useRef(null);
  const feedbackRegion = useRef(null);
  const focusAfterAttempt = useRef(null);
  const [status, setStatus] = useState("idle");
  const [retrySeconds, setRetrySeconds] = useState(0);
  const [validationError, setValidationError] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [drafts, setDrafts] = useState({ subject: "", message: "" });
  const [composingField, setComposingField] = useState(null);
  const { name: invalidField, message: fieldError } = validationError ?? {};
  const isLoading = status === "verifying" || status === "sending";
  const simulatesDelivery = process.env.NODE_ENV === "development";
  const isConfigured = Boolean(
    recaptchaSiteKey && (simulatesDelivery || (emailjsServiceId && emailjsTemplateId && emailjsPublicKey))
  );
  const fieldsDisabled = !isConfigured || isLoading;

  const updateCountdown = () => {
    const remaining = Math.max(0, retryAt.current - Date.now());
    setRetrySeconds(Math.ceil(remaining / 1000));
    if (remaining > 0) {
      cooldownTimer.current = setTimeout(updateCountdown, Math.min(1000, remaining));
    }
  };

  useEffect(() => {
    mounted.current = true;
    try {
      const savedRetryAt = Number(sessionStorage.getItem(COOLDOWN_KEY));
      if (Number.isFinite(savedRetryAt)) retryAt.current = savedRetryAt;
    } catch {
      // The current visit still has a cooldown when storage is unavailable.
    }
    updateCountdown();
    return () => {
      mounted.current = false;
      clearTimeout(cooldownTimer.current);
    };
    // The countdown reads refs and keeps its original timer for this mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isLoading || !focusAfterAttempt.current) return;
    const target = focusAfterAttempt.current;
    focusAfterAttempt.current = null;
    target.current?.focus();
  }, [isLoading, feedback]);

  const validateForm = () => {
    const values = {};
    for (const [name, limit] of Object.entries(FIELD_LIMITS)) {
      const field = form.current.elements.namedItem(name);
      const value = field.value.trim();
      field.setCustomValidity("");
      let error = "";
      if (!value) error = "Please complete this field.";
      else if (value.length > limit) {
        const excess = value.length - limit;
        error = `Remove ${excess} ${excess === 1 ? "character" : "characters"} to meet the ${limit}-character limit.`;
      }
      else if (name === "email" && field.validity.typeMismatch) error = "Please enter a valid email address.";
      if (error) {
        field.setCustomValidity(error);
        setValidationError({ name, message: error });
        field.focus();
        return null;
      }
      values[name] = value;
    }
    setValidationError(null);
    return values;
  };

  const sendEmail = async (event) => {
    event.preventDefault();
    if (!isConfigured || submitting.current || Date.now() < retryAt.current || form.current.elements.website.value) return;
    setFeedback(null);
    const values = validateForm();
    if (!values) return;

    const startedWithFocus = form.current.contains(document.activeElement);
    const recoverFocus = (target) => {
      const { activeElement } = document;
      if (activeElement === cancelButton.current ||
        (startedWithFocus && (activeElement === document.body || activeElement === submitButton.current))) {
        focusAfterAttempt.current = target;
      }
    };

    submitting.current = true;
    setStatus("verifying");
    let token;
    try {
      token = await recaptcha.current.execute();
    } catch (error) {
      submitting.current = false;
      if (mounted.current) {
        recoverFocus(error.name === "AbortError" ? submitButton : feedbackRegion);
        setStatus("idle");
        if (error.name !== "AbortError") setFeedback({ type: "error", message: error.message });
      }
      return;
    }
    if (!mounted.current) return;

    setStatus("sending");
    retryAt.current = Date.now() + 30000;
    try {
      sessionStorage.setItem(COOLDOWN_KEY, String(retryAt.current));
    } catch {
      // Storage restrictions do not prevent this message from being sent.
    }
    updateCountdown();
    try {
      if (!simulatesDelivery) {
        await emailjs.send(emailjsServiceId, emailjsTemplateId, {
          ...values,
          time: new Date().toISOString(),
          "g-recaptcha-response": token,
        }, emailjsPublicKey);
      }
      if (mounted.current) {
        setFeedback({
          type: "success",
          message: simulatesDelivery ? "Test complete. Delivery was simulated." : "Message sent.",
        });
        form.current.reset();
        setDrafts({ subject: "", message: "" });
      }
    } catch {
      if (mounted.current) setFeedback({ type: "error", message: "Couldn’t send your message." });
    } finally {
      submitting.current = false;
      if (mounted.current) {
        recoverFocus(feedbackRegion);
        setStatus("idle");
        recaptcha.current.reset();
      }
    }
  };

  let buttonText = simulatesDelivery ? "Test Message" : "Send Message";
  if (status === "verifying") buttonText = "Verifying...";
  else if (status === "sending") buttonText = "Sending...";

  const showCooldown = !isLoading && retrySeconds > 0;
  let cooldownText = `You can send a message in ${retrySeconds}s.`;
  if (feedback?.type === "success") cooldownText = `You can send another message in ${retrySeconds}s.`;
  else if (feedback?.type === "error") cooldownText = `Try again in ${retrySeconds}s.`;

  const clearFieldError = (event) => {
    const { name, value } = event.target;
    if (name === "subject" || name === "message") setDrafts((current) => ({ ...current, [name]: value }));
    event.target.setCustomValidity("");
    if (name === invalidField) setValidationError(null);
  };

  const keepMessageVisible = (event) => {
    const field = event.currentTarget;
    // Let the browser finish its focus scroll before checking the fixed controls.
    window.requestAnimationFrame(() => {
      if (document.activeElement !== field) return;
      const bounds = field.getBoundingClientRect();
      const fixedControls = document.querySelectorAll("nav.header, .theme-switcher-label, .back-to-top:not([hidden])");
      const covered = Array.from(fixedControls).some((control) => {
        const box = control.getBoundingClientRect();
        return box.width > 0 && box.height > 0 &&
          bounds.left - 2 < box.right && bounds.right + 2 > box.left &&
          bounds.top - 2 < box.bottom && bounds.bottom + 2 > box.top;
      });
      if (covered) {
        field.scrollIntoView({ block: "center", behavior: "instant" });
      }
    });
  };

  return (
    <>
      <form id="myForm" className="contactform" ref={form} onSubmit={sendEmail} noValidate aria-busy={isLoading}
        onCompositionStart={(event) => setComposingField(event.target.name)}
        onCompositionEnd={() => setComposingField(null)}>
        {!isConfigured && <p>The contact form is unavailable. You can email me directly.</p>}
        <div aria-hidden="true" style={{ position: "absolute", left: "-9999px" }}>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </div>
        <div className="row">
          <div className="col-12 col-md-6">
            <div className="form-group">
              <label htmlFor="contact-name">YOUR NAME</label>
              <input
                type="text"
                id="contact-name"
                name="name"
                autoComplete="name"
                required
                aria-invalid={invalidField === "name" || undefined}
                aria-describedby={invalidField === "name" ? "contact-name-error" : undefined}
                disabled={fieldsDisabled}
                onInput={clearFieldError}
              />
              {invalidField === "name" && (
                <p id="contact-name-error" className="contact-field-error" role="alert">{fieldError}</p>
              )}
            </div>
          </div>

          <div className="col-12 col-md-6">
            <div className="form-group">
              <label htmlFor="contact-email">YOUR EMAIL</label>
              <input
                type="email"
                id="contact-email"
                name="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                required
                aria-invalid={invalidField === "email" || undefined}
                aria-describedby={invalidField === "email" ? "contact-email-error" : undefined}
                disabled={fieldsDisabled}
                onInput={clearFieldError}
              />
              {invalidField === "email" && (
                <p id="contact-email-error" className="contact-field-error" role="alert">{fieldError}</p>
              )}
            </div>
          </div>

          <div className="col-12">
            <div className="form-group">
              <label htmlFor="contact-subject">YOUR SUBJECT</label>
              <input
                type="text"
                id="contact-subject"
                name="subject"
                required
                aria-invalid={invalidField === "subject" || undefined}
                aria-describedby={invalidField === "subject" ? "contact-subject-error" : "contact-subject-limit"}
                disabled={fieldsDisabled}
                onInput={clearFieldError}
              />
              {invalidField === "subject" ? (
                <p id="contact-subject-error" className="contact-field-error" role="alert">{fieldError}</p>
              ) : (
                <CharacterCount id="contact-subject-limit" value={drafts.subject} limit={FIELD_LIMITS.subject} composing={composingField === "subject"} />
              )}
            </div>
          </div>

          <div className="col-12">
            <div className="form-group">
              <label htmlFor="contact-message">YOUR MESSAGE</label>
              <textarea
                id="contact-message"
                name="message"
                required
                aria-invalid={invalidField === "message" || undefined}
                aria-describedby={invalidField === "message" ? "contact-message-error" : "contact-message-limit"}
                disabled={fieldsDisabled}
                onFocus={keepMessageVisible}
                onInput={clearFieldError}
              />
              {invalidField === "message" ? (
                <p id="contact-message-error" className="contact-field-error" role="alert">{fieldError}</p>
              ) : (
                <CharacterCount id="contact-message-limit" value={drafts.message} limit={FIELD_LIMITS.message} composing={composingField === "message"} />
              )}
            </div>
          </div>

          <div className="col-12">
            <button ref={submitButton} type="submit" className="button" disabled={fieldsDisabled || retrySeconds > 0}
              aria-describedby={showCooldown ? "contact-cooldown" : undefined}>
              <span className="button-text">
                {buttonText}
              </span>
              <span className="button-icon fa fa-paper-plane" aria-hidden="true"></span>
            </button>
            {status === "verifying" && (
              <button ref={cancelButton} type="button" className="contact-verification-cancel" onClick={() => recaptcha.current.cancel()}>
                Cancel verification
              </button>
            )}
            <div ref={feedbackRegion} tabIndex={-1} className={`contact-feedback ${feedback?.type || ""}`} role="status" aria-atomic="true">
              {feedback?.message}
            </div>
            {showCooldown && <p id="contact-cooldown" className="contact-cooldown">{cooldownText}</p>}
            {isConfigured && (
              <p className="recaptcha-disclaimer open-sans-font">
                This site is protected by reCAPTCHA and the Google{" "}
                <ExternalTextLink href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer nofollow">Privacy Policy</ExternalTextLink>
                {" "}and{" "}
                <ExternalTextLink href="https://policies.google.com/terms" target="_blank" rel="noopener noreferrer nofollow">Terms of Service</ExternalTextLink>
                {" "}apply.
              </p>
            )}
          </div>

        </div>
      </form>
      {isConfigured && <InvisibleRecaptcha ref={recaptcha} />}
    </>
  );
};

export default Contact;
