/**
 * Small, fast syntax highlighter (no dependencies). Tokenises one line at a
 * time with a single combined regex; multi-line strings/comments carry state
 * between lines. Good enough for reading agent output; not a parser.
 */

const PY_KW = 'False|None|True|and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield|match|case|self|cls';
const PY_BI = 'print|len|range|str|int|float|dict|list|set|tuple|bool|open|super|isinstance|enumerate|zip|map|filter|sorted|min|max|sum|any|all|abs|round|input|type|getattr|setattr|hasattr|Exception|ValueError|KeyError|TypeError|RuntimeError|property|staticmethod|classmethod|dataclass';
const JS_KW = 'break|case|catch|class|const|continue|debugger|default|delete|do|else|export|extends|finally|for|from|function|if|import|in|instanceof|let|new|of|return|super|switch|this|throw|try|typeof|var|void|while|with|yield|async|await|static|get|set|null|undefined|true|false|interface|type|enum|implements|as';
const JS_BI = 'console|Math|JSON|Object|Array|String|Number|Promise|Map|Set|Date|Error|window|document|require|module|process';

function build(lang) {
  if (lang === 'python') {
    return {
      re: new RegExp(
        [
          '(#.*$)', // 1 comment
          '((?:[rbfuRBFU]{0,2})(?:"""|\'\'\'))', // 2 triple-quote start
          '((?:[rbfuRBFU]{0,2})"(?:[^"\\\\]|\\\\.)*"|(?:[rbfuRBFU]{0,2})\'(?:[^\'\\\\]|\\\\.)*\')', // 3 string
          '(@[\\w.]+)', // 4 decorator
          `\\b(${PY_KW})\\b`, // 5 keyword
          `\\b(${PY_BI})\\b`, // 6 builtin
          '\\b(\\d[\\d_]*(?:\\.\\d+)?(?:e[+-]?\\d+)?j?)\\b', // 7 number
          '\\b([A-Z][A-Za-z0-9_]*)\\b', // 8 class-ish
          '\\b([a-z_][\\w]*)(?=\\s*\\()', // 9 function call/def
        ].join('|'),
        'g',
      ),
      triple: true,
    };
  }
  if (lang === 'js') {
    return {
      re: new RegExp(
        [
          '(\\/\\/.*$)',
          '(\\/\\*)',
          '("(?:[^"\\\\]|\\\\.)*"|\'(?:[^\'\\\\]|\\\\.)*\'|`(?:[^`\\\\]|\\\\.)*`)',
          '(@[\\w.]+)',
          `\\b(${JS_KW})\\b`,
          `\\b(${JS_BI})\\b`,
          '\\b(\\d[\\d_]*(?:\\.\\d+)?)\\b',
          '\\b([A-Z][A-Za-z0-9_]*)\\b',
          '\\b([a-zA-Z_$][\\w$]*)(?=\\s*\\()',
        ].join('|'),
        'g',
      ),
      block: true,
    };
  }
  if (lang === 'json') {
    return { re: /("(?:[^"\\]|\\.)*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)/g, json: true };
  }
  if (lang === 'shell' || lang === 'toml' || lang === 'yaml' || lang === 'text') {
    return { re: /(#.*$)|("(?:[^"\\]|\\.)*"|'[^']*')|\b(\d+(?:\.\d+)?)\b/g, simple: true };
  }
  return null;
}

const cache = new Map();
export function languageOf(path = '') {
  const ext = path.toLowerCase().split('.').pop();
  if (ext === 'py' || ext === 'pyi') return 'python';
  if (['js', 'jsx', 'ts', 'tsx', 'mjs', 'cjs', 'java', 'c', 'cpp', 'h', 'cs', 'go', 'rs', 'kt', 'swift', 'php', 'css', 'scss'].includes(ext)) return 'js';
  if (ext === 'json') return 'json';
  if (['sh', 'bash', 'ps1', 'bat', 'toml', 'yaml', 'yml', 'ini', 'cfg', 'txt', 'env'].includes(ext)) return 'shell';
  if (ext === 'md') return 'markdown';
  return 'text';
}

export function languageLabel(path = '') {
  const ext = path.toLowerCase().split('.').pop();
  return ({ py: 'Python', js: 'JavaScript', jsx: 'JSX', ts: 'TypeScript', tsx: 'TSX', json: 'JSON', md: 'Markdown', txt: 'Plain text', html: 'HTML', css: 'CSS', toml: 'TOML', yaml: 'YAML', yml: 'YAML', sh: 'Shell' })[ext] || ext.toUpperCase();
}

/** Returns an array (one per line) of token arrays: [{t: className|null, v: text}] */
export function highlight(text, lang) {
  const lines = text.split('\n');
  if (lang === 'markdown') return lines.map(mdLine);
  const spec = cache.get(lang) || build(lang);
  if (spec) cache.set(lang, spec);
  if (!spec || text.length > 400_000) return lines.map((l) => [{ t: null, v: l }]);

  const out = [];
  let open = null; // carried multi-line state: '"""', "'''", or '*/'
  for (const line of lines) {
    const toks = [];
    let i = 0;
    if (open) {
      const end = line.indexOf(open);
      if (end === -1) { out.push([{ t: 't-' + (open === '*/' ? 'com' : 'str'), v: line }]); continue; }
      toks.push({ t: open === '*/' ? 't-com' : 't-str', v: line.slice(0, end + open.length) });
      i = end + open.length;
      open = null;
    }
    spec.re.lastIndex = i;
    let m;
    while ((m = spec.re.exec(line))) {
      if (m.index > i) toks.push({ t: null, v: line.slice(i, m.index) });
      if (spec.json) {
        if (m[1]) toks.push({ t: m[2] ? 't-fn' : 't-str', v: m[1] }), m[2] && toks.push({ t: 't-op', v: m[2] });
        else if (m[3]) toks.push({ t: 't-kw', v: m[3] });
        else toks.push({ t: 't-num', v: m[4] });
      } else if (spec.simple) {
        toks.push({ t: m[1] ? 't-com' : m[2] ? 't-str' : 't-num', v: m[0] });
      } else if (m[1]) {
        toks.push({ t: 't-com', v: m[1] });
      } else if (m[2]) {
        // multi-line opener
        const delim = spec.triple ? m[2].replace(/^[rbfuRBFU]+/, '') : '*/';
        const rest = line.slice(m.index + m[2].length);
        const end = rest.indexOf(delim);
        if (end === -1) {
          toks.push({ t: spec.triple ? 't-str' : 't-com', v: line.slice(m.index) });
          open = delim;
          i = line.length;
          break;
        }
        const seg = m[2] + rest.slice(0, end + delim.length);
        toks.push({ t: spec.triple ? 't-str' : 't-com', v: seg });
        spec.re.lastIndex = m.index + seg.length;
        i = spec.re.lastIndex;
        continue;
      } else if (m[3]) toks.push({ t: 't-str', v: m[3] });
      else if (m[4]) toks.push({ t: 't-dec', v: m[4] });
      else if (m[5]) toks.push({ t: 't-kw', v: m[5] });
      else if (m[6]) toks.push({ t: 't-bi', v: m[6] });
      else if (m[7]) toks.push({ t: 't-num', v: m[7] });
      else if (m[8]) toks.push({ t: 't-cls', v: m[8] });
      else if (m[9]) toks.push({ t: 't-fn', v: m[9] });
      i = m.index + m[0].length;
      if (m[0].length === 0) spec.re.lastIndex++;
    }
    if (i < line.length) toks.push({ t: null, v: line.slice(i) });
    out.push(toks);
  }
  return out;
}

function mdLine(line) {
  if (/^#{1,6}\s/.test(line)) return [{ t: 't-kw', v: line }];
  if (/^\s*([-*+]|\d+\.)\s/.test(line)) {
    const m = line.match(/^(\s*(?:[-*+]|\d+\.)\s)(.*)$/);
    return [{ t: 't-dec', v: m[1] }, { t: null, v: m[2] }];
  }
  if (/^\s*```/.test(line)) return [{ t: 't-com', v: line }];
  return [{ t: null, v: line }];
}
