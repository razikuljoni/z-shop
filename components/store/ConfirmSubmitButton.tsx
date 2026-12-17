'use client';

import type { ButtonHTMLAttributes } from 'react';

/** Submit button that asks for confirmation before destructive actions. */
export function ConfirmSubmitButton({
  confirmMessage,
  onClick,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { confirmMessage: string }) {
  return (
    <button
      type="submit"
      onClick={(event) => {
        if (!window.confirm(confirmMessage)) event.preventDefault();
        onClick?.(event);
      }}
      {...props}
    />
  );
}
