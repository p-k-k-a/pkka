"use client";

import { useCallback, useState } from "react";

export function useFieldErrors() {
  const [errors, setErrors] = useState<Record<string, string>>({});

  const clear = useCallback((...fields: string[]) => {
    setErrors((previous) => {
      if (!fields.some((field) => field in previous)) return previous;
      const next = { ...previous };
      for (const field of fields) delete next[field];
      return next;
    });
  }, []);

  const set = useCallback((field: string, message: string) => {
    setErrors((previous) => ({ ...previous, [field]: message }));
  }, []);

  const reset = useCallback(() => setErrors({}), []);

  return { errors, setErrors, set, clear, reset };
}

export function FieldError({ id, message }: { id?: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-destructive text-sm font-medium">
      {message}
    </p>
  );
}
