const REGEX_META = /[.*+?^${}()|[\]\\]/g;

export const escapeRegex = (value) => String(value).replace(REGEX_META, '\\$&');
