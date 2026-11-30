"use client";

import { useCallback, useState } from "react";

/**
 * Starea unui câmp care se verifică singur, ca în formularele bune:
 *
 * - cât omul scrie prima dată, nu-l certăm: eroarea apare abia când iese din
 *   câmp sau când apasă „Trimite";
 * - din clipa în care a văzut o eroare, câmpul se reverifică la fiecare literă,
 *   ca mesajul să dispară exact când a reparat greșeala;
 * - o eroare venită de la server se arată până la următoarea modificare.
 */
export function useField(validate: (value: string) => string | null, initial = "") {
  const [value, setRawValue] = useState(initial);
  const [touched, setTouched] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const localError = validate(value);
  const error = serverError ?? (touched ? localError : null);

  // Funcții stabile: efectele care le folosesc nu se mai declanșează la fiecare randare.
  const setValue = useCallback((next: string) => {
    setRawValue(next);
    setServerError(null);
  }, []);

  const onBlur = useCallback(() => {
    setRawValue((current) => {
      if (current) setTouched(true);
      return current;
    });
  }, []);

  return {
    value,
    error,
    /** Valid fără să fi arătat vreo eroare: pentru butoane și indicii vizuale. */
    valid: localError === null,
    setValue,
    onBlur,
    /** La trimitere: arată eroarea, dacă există, și spune dacă se poate trimite. */
    reveal: () => {
      setTouched(true);
      return localError === null;
    },
    setServerError,
  };
}
