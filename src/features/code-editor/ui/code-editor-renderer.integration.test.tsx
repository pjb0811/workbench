// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { EditorView } from '@uiw/react-codemirror';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FileEditor } from '@/features/file-editor';

import { codeEditorRenderer } from './code-editor-renderer';

afterEach(cleanup);

describe('codeEditorRenderer in FileEditor', () => {
  it('renders the file in ui-kit CodeEditor and saves with Ctrl+S', () => {
    const onSave = vi.fn();
    const view = render(
      <FileEditor
        filename="index.ts"
        content="const a = 1;"
        onChange={() => {}}
        onSave={onSave}
        renderEditor={codeEditorRenderer}
      />,
    );
    const content = view.container.querySelector(
      '[data-workbench-content] .cm-content',
    )!;

    expect(content.textContent).toBe('const a = 1;');
    expect(content.getAttribute('contenteditable')).toBe('true');

    fireEvent.keyDown(content, { key: 's', ctrlKey: true });

    expect(onSave).toHaveBeenCalledWith('const a = 1;');
  });

  it('is not editable while read-only', () => {
    const view = render(
      <FileEditor
        content="text"
        readOnly
        onChange={() => {}}
        renderEditor={codeEditorRenderer}
      />,
    );

    expect(
      view.container
        .querySelector('.cm-content')
        ?.getAttribute('contenteditable'),
    ).toBe('false');
  });

  it('selects the revealed line and reveals it again for a new request', () => {
    const content = ['one', 'two', 'three', 'four'].join('\n');
    const renderAt = (line: number) => (
      <FileEditor
        content={content}
        readOnly
        onChange={() => {}}
        reveal={{ line }}
        renderEditor={codeEditorRenderer}
      />
    );
    const view = render(renderAt(3));
    const editor = EditorView.findFromDOM(
      view.container.querySelector<HTMLElement>('.cm-editor')!,
    )!;
    const cursorLine = () =>
      editor.state.doc.lineAt(editor.state.selection.main.head).number;

    expect(cursorLine()).toBe(3);

    editor.dispatch({ selection: { anchor: 0 } });
    view.rerender(renderAt(3));

    expect(cursorLine()).toBe(3);

    view.rerender(renderAt(99));

    expect(cursorLine()).toBe(4);
  });
});
