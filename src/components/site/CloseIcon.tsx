/**
 * The close mark for chips that end something ("Schliessen", "Studio Tour
 * beenden"): a thin cross in the label colour, set after the label like the
 * "Studio Tour starten" arrow. Decorative; the chip's text names the action.
 */
export default function CloseIcon() {
  return (
    <svg
      className="close-icon"
      viewBox="0 0 10 10"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M1 1l8 8M9 1L1 9" />
    </svg>
  );
}
