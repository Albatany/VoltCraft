const TOKEN = /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|("(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?)|(^[ \t]*#[^\n]*)|\b(0[xX][\da-fA-F]+|0[bB][01]+|\d+(?:\.\d+)?[fFuUlL]*)\b|\b(void|int|long|unsigned|float|double|bool|boolean|byte|char|word|String|const|static|volatile|uint8_t|uint16_t|uint32_t|int8_t|int16_t|int32_t|size_t|if|else|for|while|do|switch|case|default|break|continue|return|true|false|HIGH|LOW|INPUT|OUTPUT|INPUT_PULLUP|LED_BUILTIN)\b|\b([A-Za-z_]\w*)(?=\s*\()/gm;
const PYTHON = /(#[^\n]*)|([fFrRbB]{0,2}(?:"{3}[\s\S]*?(?:"{3}|$)|'{3}[\s\S]*?(?:'{3}|$)|"(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?))|(^[ \t]*(?:from|import)\b[^\n#]*)|\b(0[xX][\da-fA-F]+|0[bB][01]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\b|\b(False|None|True|and|as|break|continue|def|elif|else|except|finally|for|global|if|in|is|lambda|not|or|pass|raise|return|try|while|with)\b|\b([A-Za-z_]\w*)(?=\s*\()/gm;
const KIND = ['note', 'str', 'pre', 'num', 'key', 'fn'] as const;

export interface Bit { s: string; k?: (typeof KIND)[number] }
/** Colours for the editor. It never judges the code, that is the compiler's job. */
export function highlight(code: string, py = false): Bit[] {
  const out: Bit[] = [];
  let at = 0;
  for (const m of code.matchAll(py ? PYTHON : TOKEN)) {
    if (m.index > at) out.push({ s: code.slice(at, m.index) });
    out.push({ s: m[0], k: KIND[m.slice(1).findIndex((g) => g !== undefined)] });
    at = m.index + m[0].length;
  }
  out.push({ s: code.slice(at) });
  return out;
}
