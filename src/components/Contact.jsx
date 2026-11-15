import React, { useEffect, useRef, useState } from "react";
import ExternalTextLink from "./ExternalTextLink";
import emailjs from "@emailjs/browser";
import InvisibleRecaptcha from "./InvisibleRecaptcha";
import CharacterCount from "./CharacterCount";
import { emailjsServiceId, emailjsTemplateId, emailjsPublicKey } from "../config";

const FIELD_LIMITS = { name: 100, email: 254, subject: 200, message: 5000 };
const COOLDOWN_KEY = "contact-retry-at";

const Contact = () => {
  const form = useRef(null);
  const recaptcha = useRef(null);
  const submitting = useRef(false);
  const mounted = useRef(false);
  const cooldownTimer = useRef(null);
  const retryAt = useRef(0);
  const [status, setStatus] = useState("idle");
  const [retrySeconds, setRetrySeconds] = useState(0);
  const [invalidField, setInvalidField] = useState(null);
  const [fieldError, setFieldError] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [drafts, setDrafts] = useState({ subject: "", message: "" });
  const [composingField, setComposingField] = useState(null);
  const isLoading = status === "verifying" || status === "sending";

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

  const validateForm = () => {
    const values = {};
    for (const [name, limit] of Object.entries(FIELD_LIMITS)) {
      const field = form.current.elements.namedItem(name);
      const value = field.value.trim();
      field.value = value;
      field.setCustomValidity("");
      let error = "";
      if (!value) error = "Please complete this field.";
      else if (value.length > limit) error = `Please use no more than ${limit} characters.`;
      else if (name === "email" && field.validity.typeMismatch) error = "Please enter a valid email address.";
      if (error) {
        setInvalidField(name);
        field.setCustomValidity(error);
        setFieldError(error);
        field.focus();
        return null;
      }
      values[name] = value;
    }
    setInvalidField(null);
    setFieldError("");
    return values;
  };

  const sendEmail = async (event) => {
    event.preventDefault();
    if (submitting.current || Date.now() < retryAt.current || form.current.elements.website.value) return;
    setFeedback(null);
    const values = validateForm();
    if (!values) return;

    submitting.current = true;
    setStatus("verifying");
    let token;
    try {
      token = await recaptcha.current.execute();
    } catch (error) {
      submitting.current = false;
      if (mounted.current) {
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
      await emailjs.send(emailjsServiceId, emailjsTemplateId, {
        ...values,
        time: new Date().toISOString(),
        "g-recaptcha-response": token,
      }, emailjsPublicKey);
      if (mounted.current) {
        setFeedback({ type: "success", message: "Message Sent Successfully!" });
        form.current.reset();
        setDrafts({ subject: "", message: "" });
      }
    } catch {
      if (mounted.current) setFeedback({ type: "error", message: "Failed to send message!" });
    } finally {
      submitting.current = false;
      if (mounted.current) {
        setStatus("idle");
        recaptcha.current.reset();
      }
    }
  };

  let buttonText = "Send Message";
  if (status === "verifying") buttonText = "Verifying...";
  else if (status === "sending") buttonText = "Sending...";
  else if (retrySeconds > 0) buttonText = `Try again in ${retrySeconds}s`;

  const clearFieldError = (event) => {
    const { name, value } = event.target;
    if (name === "subject" || name === "message") setDrafts((current) => ({ ...current, [name]: value }));
    event.target.setCustomValidity("");
    if (event.target.name === invalidField) {
      setInvalidField(null);
      setFieldError("");
    }
  };

  return (
    <>
      <form id="myForm" className="contactform" ref={form} onSubmit={sendEmail} noValidate aria-busy={isLoading}
        onCompositionStart={(event) => setComposingField(event.target.name)}
        onCompositionEnd={() => setComposingField(null)}>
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
                maxLength={FIELD_LIMITS.name}
                disabled={isLoading}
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
                maxLength={FIELD_LIMITS.email}
                disabled={isLoading}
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
                aria-describedby={`contact-subject-limit${invalidField === "subject" ? " contact-subject-error" : ""}`}
                maxLength={FIELD_LIMITS.subject}
                disabled={isLoading}
                onInput={clearFieldError}
              />
              <CharacterCount id="contact-subject-limit" value={drafts.subject} limit={FIELD_LIMITS.subject} composing={composingField === "subject"} />
              {invalidField === "subject" && (
                <p id="contact-subject-error" className="contact-field-error" role="alert">{fieldError}</p>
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
                aria-describedby={`contact-message-limit${invalidField === "message" ? " contact-message-error" : ""}`}
                maxLength={FIELD_LIMITS.message}
                disabled={isLoading}
                onInput={clearFieldError}
              />
              <CharacterCount id="contact-message-limit" value={drafts.message} limit={FIELD_LIMITS.message} composing={composingField === "message"} />
              {invalidField === "message" && (
                <p id="contact-message-error" className="contact-field-error" role="alert">{fieldError}</p>
              )}
            </div>
          </div>

          <div className="col-12">
            <button type="submit" className="button" disabled={isLoading || retrySeconds > 0}>
              <span className="button-text">
                {buttonText}
              </span>
              <span className="button-icon fa fa-paper-plane" aria-hidden="true"></span>
            </button>
            {status === "verifying" && (
              <button type="button" className="contact-verification-cancel" onClick={() => recaptcha.current.cancel()}>
                Cancel verification
              </button>
            )}
            <div className={`contact-feedback ${feedback?.type || ""}`} role="status" aria-atomic="true">
              {feedback?.message}
            </div>
            <p className="recaptcha-disclaimer open-sans-font">
              This site is protected by reCAPTCHA and the Google{" "}
              <ExternalTextLink href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer nofollow">Privacy Policy <small>(opens in new tab)</small></ExternalTextLink>
              {" "}and{" "}
              <ExternalTextLink href="https://policies.google.com/terms" target="_blank" rel="noopener noreferrer nofollow">Terms of Service <small>(opens in new tab)</small></ExternalTextLink>
              {" "}apply.
            </p>
          </div>

        </div>
      </form>
      <InvisibleRecaptcha ref={recaptcha} />
    </>
  );
};

export default Contact;
