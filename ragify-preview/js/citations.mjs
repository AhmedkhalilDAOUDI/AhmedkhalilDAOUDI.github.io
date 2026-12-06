const MARKER = /\[\s*\d+(?:\s*(?:,|-)\s*\d+)*\s*\]/g;

export function tokenizeCitations(text) {
  const tokens = [];
  let position = 0;
  for (const match of text.matchAll(MARKER)) {
    if (match.index > position) tokens.push({ type: 'text', value: text.slice(position, match.index) });
    const body = match[0].slice(1, -1);
    const numbers = body.includes('-')
      ? range(body)
      : body.split(',').map(Number);
    tokens.push({ type: 'citation', label: match[0], numbers: [...new Set(numbers)] });
    position = match.index + match[0].length;
  }
  if (position < text.length) tokens.push({ type: 'text', value: text.slice(position) });
  return tokens;
}

function range(body) {
  const [first, last] = body.split('-').map(Number);
  // The API allows at most 200 candidate chunks; avoid expanding untrusted ranges beyond that.
  if (first > last || last - first >= 200) return [];
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}
