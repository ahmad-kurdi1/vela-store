const MAX_LOG_TEXT_LENGTH = 500;
const REDACTIONS = [
  [/([a-z][a-z0-9+.-]*:\/\/)([^/\s:@]+):([^/\s@]+)@/gi, '$1[REDACTED]:[REDACTED]@'],
  [/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]'],
  [/\beyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*\b/g, '[REDACTED_TOKEN]'],
  [
    /(password|passwd|pwd|secret|token|authorization|api[_-]?key)(\s*[:=]\s*)("[^"]*"|'[^']*'|[^\s,;]+)/gi,
    '$1$2[REDACTED]'
  ]
];

function truncate(text) {
  return text.length > MAX_LOG_TEXT_LENGTH
    ? `${text.slice(0, MAX_LOG_TEXT_LENGTH)}...[truncated]`
    : text;
}

export function redact(value) {
  let text = typeof value === 'string' ? value : String(value ?? '');
  for (const [pattern, replacement] of REDACTIONS) {
    text = text.replace(pattern, replacement);
  }
  return truncate(text);
}

export function sanitizePath(url) {
  const raw = typeof url === 'string' ? url : '';
  const path = raw.split('?')[0].split('#')[0] || '/';
  return redact(path);
}

function write(level, event, fields) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    event
  };
  if (fields && typeof fields === 'object') {
    for (const [key, value] of Object.entries(fields)) {
      if (value === undefined) {
        continue;
      }
      if (key === 'path') {
        entry[key] = sanitizePath(value);
      } else if (typeof value === 'string') {
        entry[key] = redact(value);
      } else if (typeof value === 'number' || typeof value === 'boolean' || value === null) {
        entry[key] = value;
      } else {
        entry[key] = redact(JSON.stringify(value));
      }
    }
  }
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else {
    console.log(line);
  }
}

export function logInfo(event, fields) {
  write('info', event, fields);
}

export function logWarn(event, fields) {
  write('warn', event, fields);
}

export function logError(event, fields) {
  write('error', event, fields);
}
