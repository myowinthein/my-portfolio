import { EXTERNAL_ICON_PATH } from '../../utils/linkDecoration';

export default function ExternalTextLink({ children, className = '', ...props }) {
  return (
    <a {...props} className={`external-text-link ${className}`.trim()}>
      <span className="external-link-label">{children}</span>
      <svg className="external-link-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.8" aria-hidden="true" focusable="false">
        <path d={EXTERNAL_ICON_PATH} />
      </svg>
    </a>
  );
}
