import {
  type CSSProperties,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';

import { useSplitResize } from '@jbpark/use-hooks';

import {
  FileEditor,
  type WorkbenchColorTheme,
  type WorkbenchEditorRenderer,
  type WorkbenchEditorReveal,
} from '@/features/file-editor';
import { FileTree, type FileTreeIconRenderer } from '@/features/file-tree';

import type { WorkbenchAdapter } from '@/entities/adapter';
import type { WorkbenchNode } from '@/entities/node';

import { type OpenTab, closeTab, isDirty, moveTab } from '../model/open-tabs';
import { FileTabs, getTabElementId } from './file-tabs';

export interface WorkbenchLayoutProps {
  /** The file tree region, `[data-workbench-sidebar]`. */
  sidebar: ReactNode;
  /**
   * The tabs, save button, error and editor or empty state,
   * `[data-workbench-main]`.
   */
  main: ReactNode;
  /** The `id` of the sidebar region, for a separator's `aria-controls`. */
  sidebarId: string;
}

export interface WorkbenchOpenFileOptions {
  /** A 1-based line to select and scroll into view, passed as `reveal`. */
  line?: number;
}

/** Commands for a `Workbench`, received through its `ref`. */
export interface WorkbenchHandle {
  /**
   * Opens `node` in a tab, or activates its tab when it is already open, as a
   * tree click does. The node need not be loaded in the tree: a file's `id`
   * is what `adapter.readFile` receives. Resolves once the file is shown, or
   * when a later request replaces this one. Rejects when the read fails; the
   * widget also shows the error.
   */
  openFile: (
    node: WorkbenchNode,
    options?: WorkbenchOpenFileOptions,
  ) => Promise<void>;
}

export interface WorkbenchProps {
  /** Receives the `WorkbenchHandle`. */
  ref?: Ref<WorkbenchHandle>;
  /** Data source for the tree and the files. Replacing it reloads the tree. */
  adapter: WorkbenchAdapter;
  /**
   * Renders the editor. `@jbpark/workbench/code-editor` provides the ui-kit
   * CodeEditor renderer.
   */
  renderEditor: WorkbenchEditorRenderer;
  /**
   * Opens files without accepting edits: no save button is rendered and
   * `adapter.writeFile` is never called.
   */
  readOnly?: boolean;
  /** Renders decorative tree and tab icons. None are provided by default. */
  renderIcon?: FileTreeIconRenderer;
  /**
   * Exposed as `data-theme` on the root for consumer CSS, and passed to the
   * editor renderer as `theme`. Defaults to `'dark'`.
   */
  colorTheme?: WorkbenchColorTheme;
  /**
   * Called before a tab with unsaved edits closes from its close button or a
   * middle click. Return `false`, or a promise of `false`, to keep the tab
   * open; a thrown error or rejection also keeps it open and is shown as the
   * error. Not called for clean tabs, in read-only mode, or when replacing
   * `adapter` closes every tab.
   */
  onBeforeCloseTab?: (tab: {
    node: WorkbenchNode;
    content: string;
  }) => boolean | Promise<boolean>;
  /**
   * Initial sidebar width, in percent of the widget width. Defaults to 20 and
   * is clamped to the limits. Changing it after mount has no effect.
   */
  defaultSidebarSize?: number;
  /** Narrowest sidebar width, in percent. Defaults to 15. */
  minSidebarSize?: number;
  /** Widest sidebar width, in percent. Defaults to 50. */
  maxSidebarSize?: number;
  /**
   * Called with the new sidebar width when a drag or key press that changed
   * it ends, e.g. to persist it. Not called with `renderLayout`.
   */
  onSidebarResize?: (size: number) => void;
  /**
   * Arranges the sidebar and main regions instead of the built-in layout.
   * Without it, Workbench renders the sidebar, a resize separator and the
   * main region side by side.
   */
  renderLayout?: (props: WorkbenchLayoutProps) => ReactNode;
}

// Everything that belongs to one adapter. Responses from a replaced adapter
// are dropped by comparing `adapter` before applying them.
interface Session {
  adapter: WorkbenchAdapter;
  nodes: WorkbenchNode[];
  treeLoading: boolean;
  openingId?: string;
  tabs: OpenTab[];
  activeTabId?: string;
  /** Ids of the tabs whose save is in flight. */
  savingIds: string[];
  error?: string;
  /**
   * The line the editor of tab `tabId` moves to, until another file opens or
   * a tab is activated.
   */
  reveal?: { tabId: string; position: WorkbenchEditorReveal };
}

const createSession = (adapter: WorkbenchAdapter): Session => ({
  adapter,
  nodes: [],
  treeLoading: true,
  tabs: [],
  savingIds: [],
});

const toMessage = (reason: unknown) =>
  reason instanceof Error ? reason.message : String(reason);

const ignoreError = () => {};

const tabPanelStyle: CSSProperties = {
  display: 'flex',
  flex: 1,
  flexDirection: 'column',
  minHeight: 0,
};

export const Workbench = ({
  ref,
  adapter,
  renderEditor,
  readOnly = false,
  renderIcon,
  colorTheme = 'dark',
  onBeforeCloseTab,
  defaultSidebarSize = 20,
  minSidebarSize = 15,
  maxSidebarSize = 50,
  onSidebarResize,
  renderLayout,
}: WorkbenchProps) => {
  const [session, setSession] = useState(() => createSession(adapter));
  const savingRef = useRef(new Set<string>());
  const closingRef = useRef(new Set<string>());
  // Counts `openFile` requests. A request is current while the count is the
  // one it took, so a replaced request does not reject.
  const openRequestRef = useRef(0);
  const sidebarId = useId();
  const tabsId = useId();
  const panelId = `${tabsId}-panel`;
  const sidebar = useSplitResize({
    // The hook reads `defaultSize` only on mount and clamps only on input, so
    // a saved width outside the limits is clamped here.
    defaultSize: Math.min(
      maxSidebarSize,
      Math.max(minSidebarSize, defaultSidebarSize),
    ),
    minSize: minSidebarSize,
    maxSize: maxSidebarSize,
    onResizeEnd: onSidebarResize,
  });

  if (session.adapter !== adapter) {
    setSession(createSession(adapter));
  }

  // Applies an update only while `requested` is still the current adapter.
  const update = (
    requested: WorkbenchAdapter,
    change: (current: Session) => Session,
  ) => {
    setSession(current =>
      current.adapter === requested ? change(current) : current,
    );
  };

  useEffect(() => {
    let cancelled = false;

    // A read through the replaced adapter can no longer show its file.
    openRequestRef.current += 1;

    // `cancelled` drops a response that arrives after the adapter was
    // replaced or the widget unmounted.
    adapter.getTree().then(
      nodes => {
        if (!cancelled) {
          setSession(current => ({ ...current, nodes, treeLoading: false }));
        }
      },
      (reason: unknown) => {
        if (!cancelled) {
          setSession(current => ({
            ...current,
            treeLoading: false,
            error: toMessage(reason),
          }));
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [adapter]);

  const openFile = async (
    node: WorkbenchNode,
    { line }: WorkbenchOpenFileOptions = {},
  ) => {
    openRequestRef.current += 1;
    const request = openRequestRef.current;

    // A new object for every request, so the same line can be revealed again.
    const reveal =
      line === undefined ? undefined : { tabId: node.id, position: { line } };

    // An open file is only activated; its tab keeps the unsaved edits.
    if (session.tabs.some(tab => tab.node.id === node.id)) {
      setSession(current => ({
        ...current,
        openingId: undefined,
        activeTabId: node.id,
        error: undefined,
        reveal,
      }));

      return;
    }

    setSession(current => ({
      ...current,
      openingId: node.id,
      error: undefined,
    }));

    // Only the most recent selection may land, so a slow read cannot replace
    // a file the user opened after it.
    const isLatest = (current: Session) => current.openingId === node.id;

    try {
      const content = await adapter.readFile(node);

      update(adapter, current =>
        isLatest(current)
          ? {
              ...current,
              openingId: undefined,
              activeTabId: node.id,
              reveal,
              tabs: current.tabs.some(tab => tab.node.id === node.id)
                ? current.tabs
                : [...current.tabs, { node, content, savedContent: content }],
            }
          : current,
      );
    } catch (reason) {
      update(adapter, current =>
        isLatest(current)
          ? { ...current, openingId: undefined, error: toMessage(reason) }
          : current,
      );

      if (openRequestRef.current === request) {
        throw reason;
      }
    }
  };

  useImperativeHandle(ref, () => ({ openFile }));

  const updateTab = (
    current: Session,
    id: string,
    change: (tab: OpenTab) => OpenTab,
  ): Session => ({
    ...current,
    tabs: current.tabs.map(tab => (tab.node.id === id ? change(tab) : tab)),
  });

  const changeContent = (id: string, content: string) => {
    if (readOnly) {
      return;
    }

    setSession(current => updateTab(current, id, tab => ({ ...tab, content })));
  };

  // The save button and the editor's save shortcut both land here; the
  // shortcut passes the editor's latest text. Saves are keyed by tab, so
  // switching tabs mid-save still marks the right file as saved.
  const save = async (id: string, content: string) => {
    const tab = session.tabs.find(item => item.node.id === id);

    if (
      readOnly ||
      !tab ||
      savingRef.current.has(id) ||
      content === tab.savedContent
    ) {
      return;
    }

    const withoutSaving = (current: Session) =>
      current.savingIds.filter(savingId => savingId !== id);

    savingRef.current.add(id);
    setSession(current => ({
      ...current,
      savingIds: [...current.savingIds, id],
      error: undefined,
    }));

    try {
      await adapter.writeFile(tab.node, content);

      update(adapter, current => ({
        ...updateTab(current, id, saved => ({
          ...saved,
          savedContent: content,
        })),
        savingIds: withoutSaving(current),
      }));
    } catch (reason) {
      update(adapter, current => ({
        ...current,
        savingIds: withoutSaving(current),
        error: toMessage(reason),
      }));
    } finally {
      savingRef.current.delete(id);
    }
  };

  // Closing a dirty tab waits for `onBeforeCloseTab`. While its answer is
  // pending, the tab stays open and further close requests for it are ignored.
  // Resolves to whether the tab closed.
  const requestClose = async (id: string) => {
    const tab = session.tabs.find(item => item.node.id === id);

    if (!tab || closingRef.current.has(id)) {
      return false;
    }

    const close = () =>
      update(adapter, current => ({
        ...current,
        ...closeTab(current.tabs, current.activeTabId, id),
      }));

    if (readOnly || !isDirty(tab) || !onBeforeCloseTab) {
      close();

      return true;
    }

    closingRef.current.add(id);

    try {
      const result = onBeforeCloseTab({ node: tab.node, content: tab.content });
      // A boolean closes in the same event, without waiting a microtask.
      const isAllowed = typeof result === 'boolean' ? result : await result;

      if (isAllowed) {
        close();
      }

      return isAllowed;
    } catch (reason) {
      update(adapter, current => ({ ...current, error: toMessage(reason) }));

      return false;
    } finally {
      closingRef.current.delete(id);
    }
  };

  const { tabs, activeTabId, error } = session;
  const activeTab = tabs.find(tab => tab.node.id === activeTabId);
  const activeTabIndex = tabs.findIndex(tab => tab.node.id === activeTabId);
  const isActiveDirty = activeTab !== undefined && isDirty(activeTab);

  const tree = (
    <FileTree
      nodes={session.nodes}
      selectedId={session.openingId ?? activeTabId}
      loading={session.treeLoading}
      renderIcon={renderIcon}
      // The widget shows a read error, so the rejection needs no handling.
      onSelect={node => void openFile(node).catch(ignoreError)}
      onExpand={node => adapter.loadChildren(node)}
      onError={reason =>
        setSession(current => ({ ...current, error: reason.message }))
      }
    />
  );
  const mainRegion = (
    <div data-workbench-main aria-busy={session.openingId !== undefined}>
      {tabs.length > 0 && (
        <FileTabs
          tabs={tabs.map(tab => ({
            node: tab.node,
            dirty: !readOnly && isDirty(tab),
          }))}
          activeTabId={activeTabId}
          idPrefix={tabsId}
          panelId={panelId}
          renderIcon={renderIcon}
          onActivate={id =>
            setSession(current => ({
              ...current,
              activeTabId: id,
              reveal: undefined,
            }))
          }
          onClose={requestClose}
          onReorder={(fromId, toId) =>
            setSession(current => ({
              ...current,
              tabs: moveTab(current.tabs, fromId, toId),
            }))
          }
        />
      )}
      {!readOnly && activeTab && (
        <button
          type="button"
          data-workbench-save
          data-dirty={isActiveDirty || undefined}
          disabled={
            !isActiveDirty || session.savingIds.includes(activeTab.node.id)
          }
          onClick={() => void save(activeTab.node.id, activeTab.content)}
        >
          Save
        </button>
      )}
      {error && (
        <div role="alert" data-workbench-error>
          {error}
        </div>
      )}
      {activeTab ? (
        <div
          role="tabpanel"
          id={panelId}
          aria-labelledby={getTabElementId(tabsId, activeTabIndex)}
          // Inline, so stylesheets that size [data-workbench-editor] as a flex
          // child of [data-workbench-main] keep working through this wrapper.
          style={tabPanelStyle}
          data-workbench-panel
        >
          <FileEditor
            // A new editor per tab, so undo history never crosses files.
            key={activeTab.node.id}
            filename={activeTab.node.name}
            content={activeTab.content}
            readOnly={readOnly}
            theme={colorTheme}
            onChange={content => changeContent(activeTab.node.id, content)}
            onSave={content => void save(activeTab.node.id, content)}
            reveal={
              session.reveal?.tabId === activeTab.node.id
                ? session.reveal.position
                : undefined
            }
            renderEditor={renderEditor}
          />
        </div>
      ) : (
        <div data-workbench-empty>Select a file to open it.</div>
      )}
    </div>
  );

  if (renderLayout) {
    return (
      <div
        data-workbench
        data-theme={colorTheme}
        data-readonly={readOnly || undefined}
      >
        {renderLayout({
          sidebar: (
            <div id={sidebarId} data-workbench-sidebar>
              {tree}
            </div>
          ),
          main: mainRegion,
          sidebarId,
        })}
      </div>
    );
  }

  return (
    <div
      ref={sidebar.containerRef}
      data-workbench
      data-theme={colorTheme}
      data-readonly={readOnly || undefined}
      data-resizing={sidebar.isResizing || undefined}
    >
      <div
        id={sidebarId}
        data-workbench-sidebar
        // The width is the resize state itself, so it is set here rather than
        // left to consumer CSS.
        style={{ width: `${sidebar.size}%`, flexShrink: 0 }}
      >
        {tree}
      </div>
      <div
        {...sidebar.separatorProps}
        aria-label="Resize file tree"
        aria-controls={sidebarId}
        data-workbench-resize-handle
        data-dragging={sidebar.isResizing || undefined}
        // Without it, a touch drag scrolls the page instead of resizing.
        style={{ touchAction: 'none' }}
      />
      {mainRegion}
    </div>
  );
};
