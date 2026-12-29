import { css } from 'lit';

/** Native input styling - does not depend on any (lazily loaded / renamed) HA form component. */
export const fieldStyles = css`
  .field {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .field > span {
    font-size: 12px;
    color: var(--secondary-text-color);
  }
  .field input,
  .field textarea {
    box-sizing: border-box;
    width: 100%;
    padding: 10px 12px;
    font: inherit;
    font-size: 14px;
    color: var(--primary-text-color);
    background: var(--input-fill-color, var(--secondary-background-color, rgba(127, 127, 127, 0.1)));
    border: 1px solid var(--divider-color);
    border-radius: 4px;
  }
  .field textarea {
    min-height: 60px;
    resize: vertical;
    font-family: var(--code-font-family, monospace);
  }
  .field input:focus,
  .field textarea:focus {
    outline: none;
    border-color: var(--primary-color);
  }
  .field input:disabled {
    opacity: 0.5;
  }
  .field .note {
    font-size: 11px;
    color: var(--secondary-text-color);
  }
  button.add-btn {
    margin: 8px 0;
    padding: 8px 14px;
    font: inherit;
    cursor: pointer;
    color: var(--primary-color);
    background: transparent;
    border: 1px solid var(--primary-color);
    border-radius: 18px;
  }
`;
