function Toast() {
  return (
    <div className="toast" id="toast" role="status" aria-live="polite" aria-atomic="true">
      <svg
        className="toast-icon toast-icon-success"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M5 12.5l4.2 4.2L19 7"></path>
      </svg>
      <svg
        className="toast-icon toast-icon-error"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <circle cx="12" cy="12" r="9"></circle>
        <path d="M12 7.5v5"></path>
        <path d="M12 16.2h.01"></path>
      </svg>
      <span id="toastMessage"></span>
    </div>
  )
}

export default Toast
