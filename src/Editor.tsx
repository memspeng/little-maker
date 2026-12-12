import { punctuationHints } from './punctuation';
import { useEffect, useRef, useState } from 'react';
import { languageName, type Language } from './catalog';
import { EditorView, basicSetup } from 'codemirror';
import { EditorState } from '@codemirror/state';
import { python } from '@codemirror/lang-python';
import { cpp } from '@codemirror/lang-cpp';
export function Editor({ code, language, onChange, locate }: { locate?: { text: string }; code: string; language: Language; onChange: (code: string) => void }) {
  const [punctuation, setPunctuation] = useState('');
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const callback = useRef(onChange); callback.current = onChange;
  useEffect(() => {
    view.current = new EditorView({ parent: host.current!, state: EditorState.create({ doc: code, extensions: [basicSetup, language === 'python' ? python() : cpp(), punctuationHints(setPunctuation), EditorView.lineWrapping, EditorView.contentAttributes.of({ 'aria-label': `${languageName(language)} 代码编辑器` }), EditorView.updateListener.of(update => { if (update.docChanged) callback.current(update.state.doc.toString()); })] }) });
    return () => view.current?.destroy();
  }, [language]);
  useEffect(() => {
    const editor = view.current;
    if (editor && editor.state.doc.toString() !== code) editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: code } });
  }, [code]);
  useEffect(() => {
    const editor = view.current;
    if (!locate || !editor) return;
    const from = editor.state.doc.toString().indexOf(locate.text);
    if (from < 0) return;
    editor.dispatch({ selection: { anchor: from, head: from + locate.text.length },
      effects: EditorView.scrollIntoView(from, { y: 'center' }) });
    editor.focus();
  }, [locate]);
  return <>
    {punctuation && <div className="punctuation-hint" aria-live="polite">{punctuation}</div>}
    <div className="editor" ref={host} />
  </>;
}
