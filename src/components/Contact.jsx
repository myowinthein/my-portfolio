import React, { useEffect, useRef, useState } from "react";
import emailjs from "@emailjs/browser";
import { toast } from "react-toastify";
import InvisibleRecaptcha from "./InvisibleRecaptcha";
import { toastOptions, emailjsServiceId, emailjsTemplateId, emailjsPublicKey } from "../config";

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
        field.reportValidity();
        field.focus();
        return null;
      }
      values[name] = value;
    }
    setInvalidField(null);
    return values;
  };

  const sendEmail = async (event) => {
    event.preventDefault();
    if (submitting.current || Date.now() < retryAt.current || form.current.elements.website.value) return;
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
        if (error.name !== "AbortError") toast.error(error.message, toastOptions);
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
        toast.success("Message Sent Successfully!", toastOptions);
        form.current.reset();
      }
    } catch {
      if (mounted.current) toast.error("Failed to send message!", toastOptions);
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
    event.target.setCustomValidity("");
    if (event.target.name === invalidField) setInvalidField(null);
  };

  return (
    <>
      <form id="myForm" className="contactform" ref={form} onSubmit={sendEmail} noValidate aria-busy={isLoading}>
        <div aria-hidden="true" style={{ position: "absolute", left: "-9999px" }}>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </div>
        <div className="row">
          <div className="col-12 col-md-6">
            <div className="form-group">
              <input
                type="text"
                name="name"
                placeholder="YOUR NAME"
                required
                aria-label="YOUR NAME"
                aria-invalid={invalidField === "name" || undefined}
                maxLength={FIELD_LIMITS.name}
                disabled={isLoading}
                onInput={clearFieldError}
              />
            </div>
          </div>

          <div className="col-12 col-md-6">
            <div className="form-group">
              <input
                type="email"
                name="email"
                placeholder="YOUR EMAIL"
                required
                aria-label="YOUR EMAIL"
                aria-invalid={invalidField === "email" || undefined}
                maxLength={FIELD_LIMITS.email}
                disabled={isLoading}
                onInput={clearFieldError}
              />
            </div>
          </div>

          <div className="col-12">
            <div className="form-group">
              <input
                type="text"
                name="subject"
                placeholder="YOUR SUBJECT"
                required
                aria-label="YOUR SUBJECT"
                aria-invalid={invalidField === "subject" || undefined}
                maxLength={FIELD_LIMITS.subject}
                disabled={isLoading}
                onInput={clearFieldError}
              />
            </div>
          </div>

          <div className="col-12">
            <div className="form-group">
              <textarea
                name="message"
                placeholder="YOUR MESSAGE"
                required
                aria-label="YOUR MESSAGE"
                aria-invalid={invalidField === "message" || undefined}
                maxLength={FIELD_LIMITS.message}
                disabled={isLoading}
                onInput={clearFieldError}
              />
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
            <p className="recaptcha-disclaimer open-sans-font">
              This site is protected by reCAPTCHA and the Google{" "}
              <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer nofollow">Privacy Policy</a>
              {" "}and{" "}
              <a href="https://policies.google.com/terms" target="_blank" rel="noopener noreferrer nofollow">Terms of Service</a>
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
