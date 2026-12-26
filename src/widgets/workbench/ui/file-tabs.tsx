import {
  type CSSProperties,
  type KeyboardEvent,
  useEffect,
  useReducer,
  useRef,
  useState,
} from 'react';

import type { FileTreeIconRenderer } from '@/features/file-tree';

import type { WorkbenchNode } from '@/entities/node';

export interface FileTab {
  node: WorkbenchNode;
  /** The tab has unsaved edits. */
  dirty: boolean;
}

export interface FileTabsProps {
  tabs: FileTab[];
  activeTabId?: string;
  /** Prefix of the tab element ids; see `getTabElementId`. */
  idPrefix: string;
  /** Id of the tab panel that every tab controls. */
  panelId: string;
  /** Renders a decorative icon, called with `expanded: false`. */
  renderIcon?: FileTreeIconRenderer;
  onActivate: (id: string) => void;
  /** Resolves to whether the tab closed. */
  onClose: (id: string) => Promise<boolean>;
  /** Moves the `fromId` tab to the position of the `toId` tab. */
  onReorder: (fromId: string, toId: string) => void;
}

// Reordering uses native HTML drag and drop, so the bundle carries no drag
// library. The tree's react-dnd backend listens for drag events on `window`
// and would reject or break a drag it did not start, so tab drags use their
// own data type and stop propagating at the tab.
const TAB_DATA_TYPE = 'application/x-workbench-tab';

// Keeps the reorder announcement out of sight but readable by assistive
// technology, without a stylesheet.
const visuallyHidden: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
};

/** Id of the tab element at `index`, shared with the panel's `aria-labelledby`. */
export const getTabElementId = (prefix: string, index: number) =>
  `${prefix}-tab-${index}`;

const hasModifier = (event: KeyboardEvent) =>
  event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;

// Focus moves to the active tab once a closed tab is gone.
const FOCUS_ACTIVE = Symbol('active tab');

export const FileTabs = ({
  tabs,
  activeTabId,
  idPrefix,
  panelId,
  renderIcon,
  onActivate,
  onClose,
  onReorder,
}: FileTabsProps) => {
  const [draggingId, setDraggingId] = useState<string>();
  const [dropTargetId, setDropTargetId] = useState<string>();
  const [announcement, setAnnouncement] = useState('');
  const [focusedId, setFocusedId] = useState<string>();
  const tabRefs = useRef(new Map<string, HTMLButtonElement>());
  // A tab to focus after the next render: React moves a reordered tab's
  // element, which drops its focus, and a closed tab takes its focus along.
  const pendingFocusRef = useRef<string | typeof FOCUS_ACTIVE>(undefined);
  const [, rerender] = useReducer((count: number) => count + 1, 0);

  // The tab that focus enters on: the active one, or the first.
  const entryId = tabs.some(tab => tab.node.id === activeTabId)
    ? activeTabId
    : tabs[0]?.node.id;
  // Only one tab is in the tab order, so Tab always leaves the tab list: the
  // focused tab while focus is inside, otherwise the entry tab.
  const tabbableId = tabs.some(tab => tab.node.id === focusedId)
    ? focusedId
    : entryId;

  const endDrag = () => {
    setDraggingId(undefined);
    setDropTargetId(undefined);
  };

  const focusTab = (index: number) => {
    const tab = tabs[(index + tabs.length) % tabs.length];

    tabRefs.current.get(tab.node.id)?.focus();
  };

  const moveFocusedTab = (index: number, offset: -1 | 1) => {
    const target = tabs[index + offset];

    if (!target) {
      return;
    }

    const { node } = tabs[index];

    pendingFocusRef.current = node.id;
    onReorder(node.id, target.node.id);
    setAnnouncement(
      `${node.name} moved to position ${index + offset + 1} of ${tabs.length}`,
    );
  };

  const closeFocusedTab = async (id: string) => {
    if (await onClose(id)) {
      pendingFocusRef.current = FOCUS_ACTIVE;
      rerender();
    }
  };

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const { key } = event;
    const isArrow = key === 'ArrowLeft' || key === 'ArrowRight';
    const offset = key === 'ArrowLeft' ? -1 : 1;

    if (isArrow && event.altKey && event.shiftKey) {
      if (event.ctrlKey || event.metaKey) {
        return;
      }

      event.preventDefault();
      moveFocusedTab(index, offset);

      return;
    }

    if (hasModifier(event)) {
      return;
    }

    if (key === 'Delete' || key === 'Backspace') {
      event.preventDefault();
      void closeFocusedTab(tabs[index].node.id);

      return;
    }

    const next = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      Home: 0,
      End: tabs.length - 1,
    }[key];

    if (next !== undefined) {
      event.preventDefault();
      focusTab(next);
    }
  };

  useEffect(() => {
    const pending = pendingFocusRef.current;

    if (pending === undefined) {
      return;
    }

    const id = pending === FOCUS_ACTIVE ? entryId : pending;

    pendingFocusRef.current = undefined;

    if (id !== undefined) {
      tabRefs.current.get(id)?.focus();
    }
  });

  return (
    <>
      <div role="tablist" aria-label="Open files" data-workbench-tabs>
        {tabs.map(({ node, dirty }, index) => {
          const isActive = node.id === activeTabId;
          const isDropTarget =
            draggingId !== undefined &&
            node.id !== draggingId &&
            node.id === dropTargetId;
          const icon = renderIcon?.({ node, expanded: false });

          return (
            <div
              key={node.id}
              role="presentation"
              draggable
              data-workbench-tab
              data-active={isActive || undefined}
              data-dirty={dirty || undefined}
              data-dragging={node.id === draggingId || undefined}
              data-drop-target={isDropTarget || undefined}
              onDragStart={event => {
                event.stopPropagation();
                // Firefox starts a drag only when data is set.
                event.dataTransfer.setData(TAB_DATA_TYPE, node.id);
                event.dataTransfer.effectAllowed = 'move';
                setDraggingId(node.id);
              }}
              onDragEnter={event => {
                if (draggingId !== undefined) {
                  event.stopPropagation();
                }
              }}
              onDragOver={event => {
                if (draggingId === undefined) {
                  return;
                }

                event.stopPropagation();
                event.preventDefault();
                event.dataTransfer.dropEffect = 'move';
                setDropTargetId(node.id);
              }}
              onDrop={event => {
                if (draggingId === undefined) {
                  return;
                }

                event.stopPropagation();
                event.preventDefault();

                if (draggingId !== node.id) {
                  onReorder(draggingId, node.id);
                }

                endDrag();
              }}
              onDragEnd={endDrag}
            >
              <button
                ref={element => {
                  if (element) {
                    tabRefs.current.set(node.id, element);
                  } else {
                    tabRefs.current.delete(node.id);
                  }
                }}
                type="button"
                role="tab"
                id={getTabElementId(idPrefix, index)}
                aria-selected={isActive}
                aria-controls={panelId}
                tabIndex={node.id === tabbableId ? 0 : -1}
                title={node.name}
                data-workbench-tab-label
                onClick={() => onActivate(node.id)}
                onKeyDown={event => handleTabKeyDown(event, index)}
                onFocus={() => setFocusedId(node.id)}
                onBlur={() => setFocusedId(undefined)}
                // Middle click closes, as in most editors.
                onAuxClick={event => {
                  if (event.button === 1) {
                    void onClose(node.id);
                  }
                }}
              >
                {icon != null && (
                  <span aria-hidden="true" data-workbench-tab-icon>
                    {icon}
                  </span>
                )}
                <span data-workbench-tab-name>{node.name}</span>
              </button>
              <button
                type="button"
                // Out of the tab order: Delete or Backspace on the tab closes it.
                tabIndex={-1}
                aria-label={
                  dirty ? `Close ${node.name} (unsaved)` : `Close ${node.name}`
                }
                data-workbench-tab-close
                onClick={() => void onClose(node.id)}
              >
                ×
              </button>
            </div>
          );
        })}
      </div>
      <div aria-live="polite" style={visuallyHidden} data-workbench-tabs-status>
        {announcement}
      </div>
    </>
  );
};
