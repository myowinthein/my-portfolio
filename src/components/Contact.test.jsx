import React, { StrictMode, useEffect } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render as renderComponent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import emailjs from '@emailjs/browser';
import Contact from './Contact';
import Wrapper from '../layout/wrapper';

const render = (component) => renderComponent(<Wrapper>{component}</Wrapper>);

const contactConfig = vi.hoisted(() => ({
  emailjsTemplateId: 'test-template',
  recaptchaSiteKey: 'test-site-key',
}));

vi.mock('@emailjs/browser', () => ({ default: { send: vi.fn() } }));
vi.mock('../config', () => ({
  email: 'portfolio@example.com',
  emailjsServiceId: 'test-service',
  get emailjsTemplateId() { return contactConfig.emailjsTemplateId; },
  emailjsPublicKey: 'test-public-key',
  get recaptchaSiteKey() { return contactConfig.recaptchaSiteKey; },
}));
vi.mock('next/script', () => ({
  default: function MockScript(props) {
    const { onReady } = props;
    scriptCallbacks = props;
    useEffect(() => { onReady(); }, [onReady]);
    return null;
  },
}));

let scriptCallbacks;
let recaptchaCallbacks;
let captchaResponse;

const installGrecaptcha = () => {
  window.grecaptcha = {
    ready: vi.fn((callback) => callback()),
    render: vi.fn((_container, options) => {
      recaptchaCallbacks = options;
      return 'widget-1';
    }),
    execute: vi.fn(() => {
      captchaResponse = 'fake-token';
      recaptchaCallbacks.callback(captchaResponse);
    }),
    getResponse: vi.fn(() => captchaResponse),
    reset: vi.fn(() => { captchaResponse = ''; }),
  };
};

const fillForm = (overrides = {}) => {
  const values = { name: 'Jane Doe', email: 'jane@example.com', subject: 'Hello', message: 'Hi there', ...overrides };
  Object.entries(values).forEach(([name, value]) => {
    fireEvent.input(document.querySelector(`[name="${name}"]`), { target: { value } });
  });
};

const flushToasts = async () => {
  await act(async () => {
    if (vi.isFakeTimers()) await vi.advanceTimersByTimeAsync(0);
    else await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

const submit = async () => {
  await act(async () => { fireEvent.submit(document.querySelector('#myForm')); });
  await flushToasts();
};

const completeCaptcha = async (token = 'fake-token') => {
  captchaResponse = token;
  await act(async () => { recaptchaCallbacks.callback(token); });
  await flushToasts();
};

beforeEach(() => {
  vi.clearAllMocks();
  contactConfig.emailjsTemplateId = 'test-template';
  contactConfig.recaptchaSiteKey = 'test-site-key';
  emailjs.send.mockReset().mockResolvedValue(undefined);
  sessionStorage.clear();
  delete window.grecaptcha;
  captchaResponse = '';
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  delete window.grecaptcha;
});

describe('Contact', () => {
  it('verifies CAPTCHA and sends through EmailJS during local development', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    installGrecaptcha();
    window.grecaptcha.execute.mockImplementation(() => {});
    render(<Contact />);

    fillForm();
    expect(screen.getByRole('button', { name: 'Send Message' })).toBeEnabled();
    await submit();
    expect(window.grecaptcha.execute).toHaveBeenCalledOnce();
    expect(emailjs.send).not.toHaveBeenCalled();

    await completeCaptcha();
    expect(emailjs.send).toHaveBeenCalledOnce();
    expect(emailjs.send).toHaveBeenCalledWith('test-service', 'test-template', {
      name: 'Jane Doe', email: 'jane@example.com', subject: 'Hello', message: 'Hi there',
      time: expect.any(String), 'g-recaptcha-response': 'fake-token',
    }, { publicKey: 'test-public-key' });
    expect(screen.getByText('Message sent.')).toBeVisible();
    expect(screen.getByLabelText('YOUR MESSAGE')).toHaveValue('');
  });

  it('requires EmailJS settings during local development', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    contactConfig.emailjsTemplateId = undefined;
    installGrecaptcha();
    render(<Contact />);

    expect(screen.getByRole('button', { name: 'Send Message' })).toBeDisabled();
    await submit();
    expect(window.grecaptcha.render).not.toHaveBeenCalled();
    expect(emailjs.send).not.toHaveBeenCalled();
  });

  it('disables contact sending and skips CAPTCHA when a setting is missing', async () => {
    contactConfig.recaptchaSiteKey = undefined;
    installGrecaptcha();
    render(<Contact />);

    expect(screen.getByText(/The contact form is unavailable/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Email me directly' })).toHaveAttribute('href', 'mailto:portfolio@example.com');
    expect(screen.getByLabelText('YOUR MESSAGE')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Send Message' })).toBeDisabled();
    await submit();
    expect(window.grecaptcha.render).not.toHaveBeenCalled();
    expect(emailjs.send).not.toHaveBeenCalled();
  });

  it.each([
    ['YOUR SUBJECT', 200],
    ['YOUR MESSAGE', 5000],
  ])('shows the %s count only near the limit and hides it after shortening', (label, limit) => {
    render(<Contact />);
    const field = screen.getByRole('textbox', { name: label });
    const count = document.getElementById(`${field.id}-limit`);
    expect(count).not.toBeVisible();
    expect(field).not.toHaveAccessibleDescription();
    expect(screen.queryByText(/Up to .* characters/)).not.toBeInTheDocument();

    const threshold = limit * 0.8;
    fireEvent.input(field, { target: { value: 'x'.repeat(threshold - 1) } });
    expect(count).not.toBeVisible();
    fireEvent.input(field, { target: { value: 'x'.repeat(threshold) } });
    expect(count).toBeVisible();
    expect(field).toHaveAccessibleDescription(`${threshold} / ${limit} characters`);

    fireEvent.input(field, { target: { value: 'Short answer' } });
    expect(count).not.toBeVisible();
    expect(field).not.toHaveAccessibleDescription();
    expect(emailjs.send).not.toHaveBeenCalled();
  });

  it('lets users paste complete answers before validating their length', () => {
    render(<Contact />);
    const fields = [['YOUR NAME', 100], ['YOUR EMAIL', 254], ['YOUR SUBJECT', 200], ['YOUR MESSAGE', 5000]];
    fields.forEach(([name]) => {
      const field = screen.getByRole('textbox', { name });
      expect(screen.getByLabelText(name)).toBe(field);
      expect(field).toBeRequired();
      expect(field).not.toHaveAttribute('maxlength');
    });
  });

  it('provides autocomplete for personal information', () => {
    render(<Contact />);
    expect(screen.getByLabelText('YOUR NAME')).toHaveAttribute('autocomplete', 'name');
    expect(screen.getByLabelText('YOUR EMAIL')).toHaveAttribute('autocomplete', 'email');
  });

  it('validates immediately and focuses an empty field before executing CAPTCHA', async () => {
    installGrecaptcha();
    render(<Contact />);
    await submit();
    const name = screen.getByRole('textbox', { name: 'YOUR NAME' });
    expect(name).toHaveFocus();
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name.validationMessage).toBe('Please complete this field.');
    expect(name).toHaveAccessibleDescription('Please complete this field.');
    expect(screen.getByRole('alert')).toHaveTextContent('Please complete this field.');
    expect(window.grecaptcha.execute).not.toHaveBeenCalled();
    expect(emailjs.send).not.toHaveBeenCalled();
    fireEvent.input(name, { target: { value: 'Jane' } });
    expect(name.validationMessage).toBe('');
    expect(name).not.toHaveAttribute('aria-invalid');
    expect(name).not.toHaveAttribute('aria-describedby');
    expect(screen.getByRole('alert')).toBeEmptyDOMElement();
  });

  it.each([
    ['name', '   ', 'Please complete this field.'],
    ['email', 'invalid-email', 'Please enter a valid email address.'],
    ['name', 'n'.repeat(101), 'Remove 1 character to meet the 100-character limit.'],
    ['email', 'e'.repeat(255), 'Remove 1 character to meet the 254-character limit.'],
    ['subject', 's'.repeat(201), 'Remove 1 character to meet the 200-character limit.'],
    ['message', 'm'.repeat(5001), 'Remove 1 character to meet the 5000-character limit.'],
  ])('rejects invalid %s values before verifying or sending', async (name, value, message) => {
    installGrecaptcha();
    render(<Contact />);
    fillForm({ [name]: value });
    await submit();
    const field = document.querySelector(`[name="${name}"]`);
    expect(field).toHaveFocus();
    expect(field.validationMessage).toBe(message);
    expect(field.value).toBe(value);
    expect(window.grecaptcha.execute).not.toHaveBeenCalled();
    expect(emailjs.send).not.toHaveBeenCalled();
  });

  it('shows one length message after submit and returns to the live count on edit', async () => {
    render(<Contact />);
    fillForm({ subject: 's'.repeat(203) });
    const subject = screen.getByRole('textbox', { name: 'YOUR SUBJECT' });
    expect(subject).toHaveAccessibleDescription('3 characters over the 200-character limit');

    await submit();
    expect(screen.getByRole('alert')).toHaveTextContent('Remove 3 characters to meet the 200-character limit.');
    expect(subject).toHaveAccessibleDescription('Remove 3 characters to meet the 200-character limit.');
    expect(screen.queryByText('3 characters over the 200-character limit')).not.toBeInTheDocument();

    fireEvent.input(subject, { target: { value: 's'.repeat(202) } });
    expect(screen.getByRole('alert')).toBeEmptyDOMElement();
    expect(subject).toHaveAccessibleDescription('2 characters over the 200-character limit');
  });

  it('ignores submissions with the honeypot filled', async () => {
    installGrecaptcha();
    render(<Contact />);
    fillForm({ website: 'bot.example' });
    await submit();
    expect(window.grecaptcha.execute).not.toHaveBeenCalled();
    expect(emailjs.send).not.toHaveBeenCalled();
  });

  it('recovers when CAPTCHA has not loaded yet', async () => {
    render(<Contact />);
    fillForm();
    await submit();
    expect(screen.getByRole('alert')).toHaveTextContent('reCAPTCHA is still loading. Please try again.');
    expect(screen.getByRole('button', { name: 'Send Message' })).toBeEnabled();
    expect(emailjs.send).not.toHaveBeenCalled();
  });

  it('sends one trimmed payload with the token and timestamp, then clears the form', async () => {
    installGrecaptcha();
    render(<Contact />);
    fillForm({ name: ' Jane Doe ', subject: ' Hello ', message: ' Hi there ' });
    await submit();
    expect(emailjs.send).toHaveBeenCalledExactlyOnceWith('test-service', 'test-template', {
      name: 'Jane Doe', email: 'jane@example.com', subject: 'Hello', message: 'Hi there',
      time: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      'g-recaptcha-response': 'fake-token',
    }, { publicKey: 'test-public-key' });
    expect(screen.getByRole('status')).toHaveTextContent('Message sent.');
    expect(screen.getByRole('textbox', { name: 'YOUR NAME' })).toHaveValue('');
    const send = screen.getByRole('button', { name: 'Send again in 30s' });
    expect(send).toHaveAttribute('aria-disabled', 'true');
    expect(send).not.toHaveAccessibleDescription();
    expect(document.querySelector('.contact-feedback, .contact-cooldown')).toBeNull();
  });

  it('blocks duplicate submits and callbacks while sending', async () => {
    vi.useFakeTimers();
    installGrecaptcha();
    let finishSend;
    emailjs.send.mockReturnValue(new Promise((resolve) => { finishSend = resolve; }));
    render(<Contact />);
    fillForm();
    await submit();
    await submit();
    await completeCaptcha();
    act(() => { recaptchaCallbacks['expired-callback'](); });
    expect(screen.getByRole('button', { name: 'Sending...' })).toBeDisabled();
    expect(screen.getByRole('textbox', { name: 'YOUR EMAIL' })).toBeDisabled();
    expect(emailjs.send).toHaveBeenCalledTimes(1);

    act(() => vi.advanceTimersByTime(9999));
    expect(screen.queryByRole('link', { name: 'Email me directly' })).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByText('This is taking longer than expected.')).toBeVisible();
    const fallback = screen.getByRole('link', { name: 'Email me directly' });
    expect(fallback).toHaveAttribute('href', 'mailto:portfolio@example.com');
    fallback.focus();
    act(() => vi.advanceTimersByTime(20000));
    await submit();
    expect(emailjs.send).toHaveBeenCalledTimes(1);

    await act(async () => { finishSend(); });
    await flushToasts();
    expect(screen.getByRole('status')).toHaveTextContent('Message sent.');
    expect(fallback).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send Message' })).toHaveFocus();
  });

  it('cancels verification and ignores late tokens before a fresh retry succeeds', async () => {
    installGrecaptcha();
    window.grecaptcha.execute.mockImplementation(() => {});
    const user = userEvent.setup();
    render(<Contact />);
    fillForm();
    await submit();
    expect(screen.getByRole('button', { name: 'Verifying...' })).toBeDisabled();
    screen.getByRole('button', { name: 'Cancel verification' }).focus();
    await user.keyboard('{Enter}');
    await completeCaptcha('cancelled-token');
    expect(emailjs.send).not.toHaveBeenCalled();
    const send = screen.getByRole('button', { name: 'Send Message' });
    expect(send).toBeEnabled();
    expect(send).toHaveFocus();
    await submit();
    captchaResponse = '';
    act(() => { recaptchaCallbacks.callback('cancelled-token'); });
    expect(emailjs.send).not.toHaveBeenCalled();
    await completeCaptcha('new-token');
    expect(emailjs.send).toHaveBeenCalledTimes(1);
    expect(emailjs.send.mock.calls[0][2]['g-recaptcha-response']).toBe('new-token');
  });

  it.each(['error', 'expired', 'empty', 'throw'])('recovers from CAPTCHA %s without consuming the cooldown', async (failure) => {
    installGrecaptcha();
    window.grecaptcha.execute.mockImplementation(() => {
      if (failure === 'throw') throw new Error('test failure');
      if (failure === 'empty') recaptchaCallbacks.callback('');
      else recaptchaCallbacks[`${failure}-callback`]();
    });
    render(<Contact />);
    fillForm();
    await submit();
    expect(screen.getByRole('alert')).not.toBeEmptyDOMElement();
    expect(screen.getByRole('button', { name: 'Send Message' })).toBeEnabled();
    expect(emailjs.send).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('contact-retry-at')).toBeNull();
  });

  it('retains the message and cooldown after a rejected send, then allows a retry', async () => {
    vi.useFakeTimers();
    installGrecaptcha();
    emailjs.send.mockRejectedValueOnce(new Error('network failure'));
    render(<Contact />);
    fillForm();
    screen.getByRole('button', { name: 'Send Message' }).focus();
    await submit();
    const feedback = screen.getByRole('alert');
    expect(feedback).toHaveTextContent('Couldn’t confirm your message was sent.');
    expect(screen.getByRole('link', { name: 'Email me directly' })).toHaveAttribute('href', 'mailto:portfolio@example.com');
    expect(screen.getByRole('textbox', { name: 'YOUR MESSAGE' })).toHaveValue('Hi there');
    const send = screen.getByRole('button', { name: 'Send again in 30s' });
    expect(send).toHaveAttribute('aria-disabled', 'true');
    expect(send).toHaveFocus();
    fireEvent.click(send);
    await submit();
    expect(emailjs.send).toHaveBeenCalledTimes(1);
    await act(async () => { vi.advanceTimersByTime(30000); });
    expect(screen.getByRole('button', { name: 'Send Message' })).toBeEnabled();
    expect(send).not.toHaveAttribute('aria-disabled');
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t confirm your message was sent.');
    await submit();
    expect(emailjs.send).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('alert')).toBeEmptyDOMElement();
  });

  it.each([
    [429, 'Too many requests. Please try again later.'],
    [422, 'Couldn’t send your message.'],
  ])('shows recovery options for EmailJS status %i', async (status, message) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    installGrecaptcha();
    emailjs.send.mockRejectedValueOnce({ status, text: 'Provider details' });
    render(<Contact />);
    fillForm();

    await submit();

    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(screen.getByRole('alert')).not.toHaveTextContent('Provider details');
    expect(screen.getByRole('link', { name: 'Email me directly' })).toHaveAttribute('href', 'mailto:portfolio@example.com');
    expect(screen.getByLabelText('YOUR EMAIL')).not.toHaveAttribute('aria-invalid');
    expect(screen.getByRole('button', { name: 'Send again in 30s' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('times out an abandoned challenge and enables a fresh attempt', async () => {
    vi.useFakeTimers();
    installGrecaptcha();
    window.grecaptcha.execute.mockImplementation(() => {});
    render(<Contact />);
    fillForm();
    await submit();
    await act(async () => { vi.advanceTimersByTime(120000); });
    await flushToasts();
    expect(screen.getByRole('alert')).toHaveTextContent('Verification timed out. Please try again.');
    expect(screen.getByRole('button', { name: 'Send Message' })).toBeEnabled();
    expect(emailjs.send).not.toHaveBeenCalled();
  });

  it('reports load failures and recovers if the script subsequently becomes ready', async () => {
    vi.useFakeTimers();
    render(<Contact />);
    fillForm();
    act(() => { vi.advanceTimersByTime(15000); });
    await submit();
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t load verification.');
    expect(screen.getByRole('link', { name: 'Email me directly' })).toHaveAttribute('href', 'mailto:portfolio@example.com');
    expect(screen.getByRole('textbox', { name: 'YOUR MESSAGE' })).toHaveValue('Hi there');
    installGrecaptcha();
    act(() => { scriptCallbacks.onReady(); });
    await submit();
    expect(emailjs.send).toHaveBeenCalledTimes(1);
  });

  it.each(['script loading', 'widget rendering'])('recovers when reCAPTCHA %s fails', async (failure) => {
    if (failure === 'widget rendering') {
      installGrecaptcha();
      window.grecaptcha.render.mockImplementation(() => { throw new Error('cannot render'); });
    }
    render(<Contact />);
    fillForm();
    if (failure === 'script loading') act(() => { scriptCallbacks.onError(); });

    await submit();
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t load verification.');
    expect(screen.getByRole('link', { name: 'Email me directly' })).toHaveAttribute('href', 'mailto:portfolio@example.com');
    expect(screen.getByRole('textbox', { name: 'YOUR MESSAGE' })).toHaveValue('Hi there');
    expect(screen.getByRole('button', { name: 'Send Message' })).toBeEnabled();
    expect(emailjs.send).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('contact-retry-at')).toBeNull();

    installGrecaptcha();
    act(() => { scriptCallbacks.onReady(); });
    await submit();
    expect(emailjs.send).toHaveBeenCalledOnce();
    expect(screen.getByRole('status')).toHaveTextContent('Message sent.');
  });

  it('ignores a token after leaving Contact and initializes again on return', async () => {
    installGrecaptcha();
    window.grecaptcha.execute.mockImplementation(() => {});
    const first = render(<Contact />);
    fillForm();
    await submit();
    const oldCallback = recaptchaCallbacks.callback;
    first.unmount();
    await act(async () => { oldCallback('late-token'); });
    expect(emailjs.send).not.toHaveBeenCalled();
    window.grecaptcha.execute.mockImplementation(() => {
      captchaResponse = 'new-token';
      recaptchaCallbacks.callback(captchaResponse);
    });
    render(<Contact />);
    fillForm();
    await submit();
    expect(window.grecaptcha.render).toHaveBeenCalledTimes(2);
    expect(emailjs.send).toHaveBeenCalledTimes(1);
  });

  it('preserves cooldown across leaving Contact and ignores results from its old form', async () => {
    installGrecaptcha();
    let finishSend;
    emailjs.send.mockReturnValueOnce(new Promise((resolve) => { finishSend = resolve; }));
    const first = render(<Contact />);
    fillForm();
    await submit();
    first.unmount();
    render(<Contact />);
    const send = screen.getByRole('button', { name: /Send again in \d+s/ });
    expect(send).toHaveAttribute('aria-disabled', 'true');
    await act(async () => { finishSend(); });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(send).toHaveAttribute('aria-disabled', 'true');
  });

  it('supports React Strict Mode without duplicating the widget', async () => {
    installGrecaptcha();
    render(<StrictMode><Contact /></StrictMode>);
    fillForm();
    await submit();
    expect(window.grecaptcha.render).toHaveBeenCalledTimes(1);
    expect(emailjs.send).toHaveBeenCalledTimes(1);
  });
});
