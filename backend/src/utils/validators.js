/**
 * Validates whether a string is a syntactically valid email address.
 */
export function isValidEmail(email) {
  if (typeof email !== 'string') {
    return false;
  }
  const trimmed = email.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

/**
 * Normalizes an Indonesian phone/WhatsApp number by stripping formatting characters.
 */
export function normalizePhone(phone) {
  if (typeof phone !== 'string') {
    return '';
  }
  return phone.trim().replace(/[\s\-().]/g, '');
}

/**
 * Validates whether a phone number follows Indonesian mobile/WhatsApp prefixes (08 or 62).
 */
export function isValidIndonesianPhone(phone) {
  const cleaned = normalizePhone(phone).replace(/^\+/, '');
  return /^(08|628)\d{7,12}$/.test(cleaned);
}

/**
 * Checks if a value is a non-empty string after trimming.
 */
export function isNonEmptyString(value, minLength = 1) {
  return typeof value === 'string' && value.trim().length >= minLength;
}

/**
 * Validates whether an optional NIK contains exactly 16 numeric digits.
 */
export function isValidNik(nik) {
  if (typeof nik !== 'string') {
    return false;
  }
  return /^\d{16}$/.test(nik.trim());
}

/**
 * Parses a YYYY-MM-DD date string strictly without rollover (e.g., rejects 2022-02-30).
 */
export function parseStrictIsoDate(dateStr) {
  if (typeof dateStr !== 'string') {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() + 1 !== month ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

/**
 * Extracts the starting 4-digit year from a schoolYear string (e.g. "2027/2028" -> 2027).
 */
export function extractSchoolYearStart(schoolYear = '2027/2028') {
  const match = /^(\d{4})/.exec(String(schoolYear || '').trim());
  return match ? Number(match[1]) : 2027;
}

/**
 * Calculates PAUD age as of July 1 of the target school year and validates 2-6 years eligibility.
 */
export function evaluatePaudAge(birthDateStr, schoolYear = '2027/2028') {
  const parsed = parseStrictIsoDate(birthDateStr);
  if (!parsed) {
    return { valid: false, reason: 'Format tanggal lahir harus YYYY-MM-DD yang valid.' };
  }

  const refYear = extractSchoolYearStart(schoolYear);
  const refMonth = 7;
  const refDay = 1;

  let years = refYear - parsed.year;
  let months = refMonth - parsed.month;
  if (refDay < parsed.day) {
    months -= 1;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  if (years < 2 || years > 6) {
    return {
      valid: false,
      reason: `Usia anak per 1 Juli ${refYear} harus antara 2 hingga 6 tahun (terhitung ${years} tahun ${months} bulan).`,
    };
  }

  return {
    valid: true,
    years,
    months,
    ageLabel: `${years} tahun ${months} bulan`,
  };
}

/**
 * Escapes SQL LIKE wildcards (% and _) for safe substring matching.
 */
export function escapeLikePattern(value) {
  return String(value || '').replace(/[\\%_]/g, '\\$&');
}
