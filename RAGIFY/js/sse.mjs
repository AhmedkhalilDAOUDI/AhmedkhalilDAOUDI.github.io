// Feed decoded text chunks from a ReadableStream; events may span any number of chunks.
export function createSSEParser(onEvent) {
  let buffer = '';
  let event = 'message';
  let data = [];

  function dispatch() {
    if (data.length) {
      const raw = data.join('\n');
      onEvent({ event, data: JSON.parse(raw) });
    }
    event = 'message';
    data = [];
  }

  function line(value) {
    if (!value) return dispatch();
    if (value.startsWith(':')) return;
    const separator = value.indexOf(':');
    const field = separator < 0 ? value : value.slice(0, separator);
    const raw = separator < 0 ? '' : value.slice(separator + 1);
    const content = raw.startsWith(' ') ? raw.slice(1) : raw;
    if (field === 'event') event = content;
    if (field === 'data') data.push(content);
  }

  return {
    push(chunk) {
      buffer += chunk;
      let end;
      while ((end = buffer.indexOf('\n')) >= 0) {
        const current = buffer.slice(0, end);
        buffer = buffer.slice(end + 1);
        line(current.endsWith('\r') ? current.slice(0, -1) : current);
      }
    },
    finish() {
      if (buffer) line(buffer.endsWith('\r') ? buffer.slice(0, -1) : buffer);
      dispatch();
      buffer = '';
    },
  };
}
