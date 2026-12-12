import { syntaxTree } from '@codemirror/language';
import { linter, type Diagnostic } from '@codemirror/lint';

const symbols = new Map([
  ['（', '('], ['）', ')'], ['【', '['], ['】', ']'], ['［', '['], ['］', ']'],
  ['｛', '{'], ['｝', '}'], ['，', ','], ['：', ':'], ['；', ';'], ['。', '.'],
  ['．', '.'], ['！', '!'], ['？', '?'], ['“', '"'], ['”', '"'], ['‘', "'"], ['’', "'"],
  ['＂', '"'], ['＇', "'"], ['＝', '='], ['＋', '+'], ['－', '-'], ['＊', '*'],
  ['／', '/'], ['％', '%'], ['＜', '<'], ['＞', '>'], ['＃', '#'], ['　', ' '],
]);
const pattern = new RegExp('[' + [...symbols.keys()].join('') + ']', 'gu');
const literals = new Set(['String', 'FormatString', 'RawString', 'CharLiteral', 'Comment', 'LineComment', 'BlockComment']);

function hint(line: number, char: string) {
  if (char === '　') return `第 ${line} 行有全角空格，请切换到英文输入法，重新输入空格。`;
  const name = char === '（' || char === '）' ? '中文括号' : '中文标点';
  return `第 ${line} 行用了${name}「${char}」，请切换到英文输入法，改成「${symbols.get(char)}」。`;
}

export function punctuationHints(show: (message: string) => void) {
  return linter(({ state }) => {
    const diagnostics: Diagnostic[] = [];
    const tree = syntaxTree(state);
    for (const match of state.doc.toString().matchAll(pattern)) {
      const from = match.index;
      if (from >= tree.length) break;
      // Quoted text is free-form, but expressions inside Python f-strings are code.
      let node = tree.resolveInner(from, 1);
      while (node.parent && !literals.has(node.name) && node.name !== 'FormatReplacement') {
        node = node.parent;
      }
      if (literals.has(node.name)) continue;
      const message = hint(state.doc.lineAt(from).number, match[0]);
      diagnostics.push({from, to: from + 1, severity: 'warning', message});
    }
    show(diagnostics[0]?.message ?? '');
    return diagnostics;
  }, { delay: 300, needsRefresh: update => syntaxTree(update.startState) !== syntaxTree(update.state) });
}

// Use the interpreter's report, not an editor buffer that may have changed since Run.
export function pythonPunctuationError(error: string) {
  const invalid = error.match(/SyntaxError: invalid (?:non-printable )?character .*?U\+([0-9A-Fa-f]{4,6})/);
  if (!invalid) return;
  const line = [...error.matchAll(/File "(?:我的作品|星星收集者)\.py", line (\d+)/g)].at(-1);
  const char = String.fromCodePoint(parseInt(invalid[1], 16));
  if (line && symbols.has(char)) return hint(Number(line[1]), char);
}
