import { COUNTRY_CODES } from "./constants";

export function getMobileMaxLength(countryCode: string): number {
  const match = COUNTRY_CODES.find((c) => c.code === countryCode);
  return match ? match.digits : 10;
}

export function getMobilePlaceholder(countryCode: string): string {
  const match = COUNTRY_CODES.find((c) => c.code === countryCode);
  return match ? match.placeholder : "Enter mobile number";
}

/** Strips non-digits, pasted country code prefixes, and trunk leading zeros (e.g. UAE 050... -> 50...). */
export function normalizeNationalMobileInput(countryCode: string, rawInput: string): string {
  const maxLen = getMobileMaxLength(countryCode);
  let digits = rawInput.replace(/\D/g, "");

  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }

  const codeDigits = countryCode.replace(/\D/g, "");
  if (codeDigits && digits.startsWith(codeDigits) && digits.length > maxLen) {
    digits = digits.slice(codeDigits.length);
  }

  digits = digits.replace(/^0+/, "");
  return digits.slice(0, maxLen);
}

export function validateMobile(countryCode: string, mobile: string): string | null {
  const digits = mobile.replace(/\D/g, "").replace(/^0+/, "");

  if (!digits) {
    return "Mobile number is required";
  }

  switch (countryCode) {
    case "+91":
      if (digits.length !== 10) {
        return "Indian mobile number must be exactly 10 digits";
      }
      if (!/^[6-9]/.test(digits)) {
        return "Indian mobile number must start with 6, 7, 8, or 9";
      }
      return null;
    case "+971":
      if (digits.length !== 9) {
        return "UAE mobile number must be 9 digits (without leading 0, e.g. 501234567)";
      }
      if (!/^5/.test(digits)) {
        return "UAE mobile number must start with 5 (e.g. 501234567)";
      }
      return null;
    case "+966":
      if (digits.length !== 9) {
        return "Saudi mobile number must be 9 digits (without leading 0, e.g. 501234567)";
      }
      if (!/^5/.test(digits)) {
        return "Saudi mobile number must start with 5";
      }
      return null;
    case "+974":
      if (digits.length !== 8) {
        return "Qatar mobile number must be exactly 8 digits";
      }
      return null;
    case "+968":
      if (digits.length !== 8) {
        return "Oman mobile number must be exactly 8 digits";
      }
      return null;
    case "+965":
      if (digits.length !== 8) {
        return "Kuwait mobile number must be exactly 8 digits";
      }
      return null;
    case "+973":
      if (digits.length !== 8) {
        return "Bahrain mobile number must be exactly 8 digits";
      }
      return null;
    case "+44":
      if (digits.length !== 10) {
        return "UK mobile number must be 10 digits (without leading 0, e.g. 7911123456)";
      }
      return null;
    case "+1":
      if (digits.length !== 10) {
        return "US/Canada mobile number must be 10 digits";
      }
      return null;
    default:
      if (digits.length < 7 || digits.length > 15) {
        return "Enter a valid mobile number";
      }
      return null;
  }
}


export function validatePassword(password: string): string | null {
  if (!password) {
    return "Password is required";
  }
  if (password.length < 6) {
    return "Password must be at least 6 characters";
  }
  if (password.length > 64) {
    return "Password must be 64 characters or fewer";
  }
  if (/\s/.test(password)) {
    return "Password cannot contain spaces";
  }
  return null;
}

export function validateEmail(email: string): string | null {
  if (!email || !email.trim()) {
    return "Email address is required";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return "Enter a valid email address";
  }
  return null;
}
