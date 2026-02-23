---
name: basecamp-selector-maintenance
description: Maintain and validate Basecamp selector mappings for the browser hotkeys extension using Chrome MCP. Use when Basecamp UI changes may have broken selectors, when hotkeys stop working on /my/readings, /projects, /projects/<projectId>, perma-toolbar menus, stacks, or mark-as-read flows, and when selectors in content-script.js must be confirmed or updated.
---

# Basecamp Selector Maintenance

Validate and refresh selectors used by `./content-script.js`.

## Open and Verify Target Pages

Use Chrome MCP to open these pages in this order:
1. `https://3.basecamp.com/<accountId>/my/readings`
2. `https://3.basecamp.com/<accountId>/projects`
3. `https://3.basecamp.com/<accountId>/projects/<projectId>`

On each page:
1. Run `take_snapshot` to confirm page context and visible landmarks.
2. Run `evaluate_script` checks from this skill.
3. Compare results with the selector map below.
4. If mismatch: patch selectors in `content-script.js`, then re-check in MCP.

## Selector Map To Validate

### A) Readings page (`/<id>/my/readings`)
Purpose: label notifications and open by digit.

Expected selectors:
1. Notification article: `article`
2. Primary link inside article: `:scope > a[href]`
3. Mark-as-read button search scope: `article querySelectorAll("button")`
4. Mark-as-read match rule: combined text/aria-label/title includes `Mark as read`

Verification script:
```js
() => {
  const items = Array.from(document.querySelectorAll('article'));
  const visible = items.filter(a => {
    const r = a.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
  });
  const withDirectLink = visible.filter(a => a.querySelector(':scope > a[href]'));
  return {
    path: location.pathname,
    visibleArticles: visible.length,
    withDirectLink: withDirectLink.length,
    sample: withDirectLink.slice(0,5).map(a => ({
      title: (a.querySelector('h4')?.textContent || '').trim().slice(0,80),
      hasMarkRead: Array.from(a.querySelectorAll('button')).some(b => {
        const txt = `${b.textContent || ''} ${b.getAttribute('aria-label') || ''} ${b.getAttribute('title') || ''}`;
        return txt.includes('Mark as read');
      })
    }))
  };
}
```

### B) Home projects page (`/<id>/projects`)
Purpose: label project cards and stack items.

Expected selectors:
1. Stack modal root: `bc-modal.stack--modal`
2. Closed state targets:
`a.card__link[href*="/projects/"], a.card__link[href*="/stacks/"], a.stack__modal-link[href*="/stacks/"]`
3. Open stack targets:
`bc-modal.stack--modal a.card__link[href*="/projects/"], bc-modal.stack--modal a.card__link[href*="/stacks/"]`
4. Stack close control:
`bc-modal.stack--modal a.stack__close`

Verification script:
```js
() => {
  const modal = document.querySelector('bc-modal.stack--modal');
  const modalOpen = !!(modal && modal.getBoundingClientRect().height > 0);
  const container = modalOpen ? modal : document.querySelector('main');
  const selector = modalOpen
    ? 'a.card__link[href*="/projects/"], a.card__link[href*="/stacks/"]'
    : 'a.card__link[href*="/projects/"], a.card__link[href*="/stacks/"], a.stack__modal-link[href*="/stacks/"]';
  const links = container ? Array.from(container.querySelectorAll(selector)).filter(el => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
  }) : [];
  const close = document.querySelector('bc-modal.stack--modal a.stack__close');
  return {
    path: location.pathname,
    modalOpen,
    visibleTargets: links.length,
    hasCloseControl: !!close,
    sample: links.slice(0,6).map(a => ({
      cls: a.className,
      href: a.getAttribute('href'),
      text: (a.textContent || '').trim().replace(/\s+/g, ' ').slice(0,60)
    }))
  };
}
```

### C) Project details page (`/<id>/projects/<projectId>`)
Purpose: label 8 project tool blocks.

Expected selectors:
1. Tool cards container targets:
`.project-tools > article.card--app.card--docked`
2. Click target inside card:
`a.card__link[href]`

Verification script:
```js
() => {
  const cards = Array.from(document.querySelectorAll('.project-tools > article.card--app.card--docked'));
  const visibleCards = cards.filter(card => {
    const r = card.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
  });
  return {
    path: location.pathname,
    totalToolCards: cards.length,
    visibleToolCards: visibleCards.length,
    withLink: visibleCards.filter(c => !!c.querySelector('a.card__link[href]')).length,
    sample: visibleCards.slice(0,8).map(c => ({
      cardClass: c.className,
      href: c.querySelector('a.card__link[href]')?.getAttribute('href') || null,
      title: (c.querySelector('h2')?.textContent || '').trim().slice(0,60)
    }))
  };
}
```

### D) Perma-toolbar menu (any page where it exists)
Purpose: `q` opens menu, `Esc` closes menu, digits pick menu items.

Expected selectors:
1. Toolbar root: `aside.perma-toolbar`
2. Open toggle: `button.action-sheet__expansion-toggle` (fallback `button[aria-label="Options menu"]`)
3. Menu content: `.action-sheet__content`
4. Menu items: `.action-sheet__content a.action-sheet__action, .action-sheet__content button.action-sheet__action`
5. Close control: `button.action-sheet__close` (fallback `button[aria-label="Close menu"]`)

Verification script:
```js
async () => {
  const toolbar = document.querySelector('aside.perma-toolbar');
  if (!toolbar) return { hasToolbar: false };

  const toggle = toolbar.querySelector('button.action-sheet__expansion-toggle, button[aria-label="Options menu"]');
  const content = toolbar.querySelector('.action-sheet__content');
  const close = toolbar.querySelector('button.action-sheet__close, button[aria-label="Close menu"]');
  if (toggle) toggle.click();
  await new Promise(r => setTimeout(r, 100));

  const items = content
    ? Array.from(content.querySelectorAll('a.action-sheet__action, button.action-sheet__action')).filter(el => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
      })
    : [];

  return {
    hasToolbar: true,
    menuOpened: toggle?.getAttribute('aria-expanded') === 'true',
    hasContent: !!content,
    hasClose: !!close,
    visibleItems: items.length,
    sample: items.slice(0,10).map(el => ({
      tag: el.tagName,
      text: (el.textContent || '').trim().slice(0,80),
      cls: el.className
    }))
  };
}
```

### E) Breadcrumb links on any page
Purpose: `b` then digit opens breadcrumb links by index wherever breadcrumb navigation exists.

Expected selectors:
1. Breadcrumb nav root (fallback chain):
- `main nav[aria-label="Breadcrumb"]`
- `main nav[aria-label*="breadcrumb" i]`
- `nav[aria-label="Breadcrumb"]`
- `nav[aria-label*="breadcrumb" i]`
2. Breadcrumb links: `a[href]` inside breadcrumb nav
3. Filter rules:
- visible links only,
- non-empty text,
- exclude `.recording-breadcrumb__jump-action`,
- dedupe by `href`,
- sort by position (top, then left).
3. Sequence key behavior:
- `b` enters breadcrumb-pick mode for ~1.2s
- next digit `1..9,0` opens matching breadcrumb link

Verification script:
```js
() => {
  const nav =
    document.querySelector('main nav[aria-label="Breadcrumb"]') ||
    document.querySelector('main nav[aria-label*="breadcrumb" i]') ||
    document.querySelector('nav[aria-label="Breadcrumb"]') ||
    document.querySelector('nav[aria-label*="breadcrumb" i]');
  const links = nav
    ? Array.from(
        nav.querySelectorAll('a[href]')
      ).filter(el => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        const text = (el.textContent || '').trim();
        return (
          r.width > 0 &&
          r.height > 0 &&
          r.bottom > 0 &&
          r.top < innerHeight &&
          s.display !== 'none' &&
          s.visibility !== 'hidden' &&
          !!text &&
          !el.classList.contains('recording-breadcrumb__jump-action')
        );
      })
    : [];

  return {
    hasBreadcrumbNav: !!nav,
    linksCount: links.length,
    sample: links.slice(0,10).map((a, i) => ({
      index: i + 1,
      text: (a.textContent || '').trim(),
      href: a.getAttribute('href')
    }))
  };
}
```

### F) Kanban board and column pages
Purpose: on board digits open columns; on column page digits open cards.

Expected selectors:
1. Board page detection: `^/\\d+/buckets/\\d+/card_tables/\\d+/?$`
2. Column page detection: `^/\\d+/buckets/\\d+/card_tables/columns/\\d+/?$`
3. Board column links:
- base query: `main a[href*="/card_tables/columns/"]`
- filter out `/edit`, hidden entries, and action menus (`.action-list`, `.action-sheet`, `.recording-breadcrumb__jump-menu`)
4. Board ordering rule:
- keep regular workflow columns first (left-to-right),
- move `Shape up`, `Not now`, `Done` columns to the end.
5. Column cards:
- `main a.kanban-card__link[href*="/card_tables/cards/"]`

Verification script:
```js
() => {
  const boardPath = /^\/\d+\/buckets\/\d+\/card_tables\/\d+\/?$/.test(location.pathname);
  const columnPath = /^\/\d+\/buckets\/\d+\/card_tables\/columns\/\d+\/?$/.test(location.pathname);

  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && s.display !== 'none' && s.visibility !== 'hidden';
  };

  const boardColumns = Array.from(document.querySelectorAll('main a[href*="/card_tables/columns/"]'))
    .filter(a => visible(a))
    .filter(a => !(a.getAttribute('href') || '').includes('/edit'))
    .filter(a => !a.classList.contains('action-list__action'))
    .filter(a => !a.closest('.action-list, .action-sheet, .recording-breadcrumb__jump-menu'));

  const tail = /^(shape up|not now|done)\b/i;
  const orderedBoardColumns = [...boardColumns].sort((a, b) => {
    const at = (a.textContent || '').trim();
    const bt = (b.textContent || '').trim();
    const ap = tail.test(at) ? 1 : 0;
    const bp = tail.test(bt) ? 1 : 0;
    if (ap !== bp) return ap - bp;
    const ar = a.getBoundingClientRect();
    const br = b.getBoundingClientRect();
    if (Math.abs(ar.top - br.top) > 4) return ar.top - br.top;
    return ar.left - br.left;
  });

  const columnCards = Array.from(document.querySelectorAll('main a.kanban-card__link[href*="/card_tables/cards/"]'))
    .filter(a => visible(a));

  return {
    path: location.pathname,
    isBoardPath: boardPath,
    isColumnPath: columnPath,
    boardColumnsCount: orderedBoardColumns.length,
    boardColumnsSample: orderedBoardColumns.slice(0,10).map((a, i) => ({ index: i + 1, text: (a.textContent || '').trim(), href: a.getAttribute('href') })),
    columnCardsCount: columnCards.length,
    columnCardsSample: columnCards.slice(0,10).map((a, i) => ({ index: i + 1, text: (a.textContent || '').trim().slice(0,80), href: a.getAttribute('href') }))
  };
}
```

### G) Native jump menu suspension (`cmd+j`)
Purpose: disable extension hotkeys while Basecamp jump/search is open.

Expected selectors/state:
1. Jump sheet marker: `.modal-sheet--jump-menu` (visible).
2. Jump input marker: `input.jump-menu__input-field` (visible/focused).
3. While open:
- extension hotkeys do not trigger,
- extension `Esc` handler does not override native close behavior.

Verification script:
```js
() => {
  const visible = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
  };

  const sheet = document.querySelector('.modal-sheet--jump-menu');
  const input = document.querySelector('input.jump-menu__input-field');
  const active = document.activeElement;

  return {
    hasSheet: !!sheet,
    sheetVisible: visible(sheet),
    hasInput: !!input,
    inputVisible: visible(input),
    inputFocused: !!(active && active.classList && active.classList.contains('jump-menu__input-field'))
  };
}
```

### H) My bookmarks page (`/<id>/my/bookmarks`)
Purpose: label bookmark links and open by digit.

Expected selectors/state:
1. Page detection regex: `^/\\d+/my/bookmarks/?$`
2. Container: `main`
3. Targets: `main a[href]`
4. Filter rules:
- visible links only,
- non-empty text content,
- dedupe by `href`,
- cap candidates by extension buffer (`maxLabelCandidates`), then final labels `1..9,0`.

Verification script:
```js
() => {
  const isBookmarksPath = /^\/\d+\/my\/bookmarks\/?$/.test(location.pathname);
  const container = document.querySelector('main');
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && s.display !== 'none' && s.visibility !== 'hidden';
  };

  const links = container
    ? Array.from(container.querySelectorAll('a[href]'))
        .filter((a) => visible(a))
        .filter((a) => !!(a.textContent || '').trim())
    : [];

  const seen = new Set();
  const deduped = [];
  for (const link of links) {
    if (seen.has(link.href)) continue;
    seen.add(link.href);
    deduped.push(link);
  }

  return {
    path: location.pathname,
    isBookmarksPath,
    hasMain: !!container,
    visibleLinks: links.length,
    dedupedLinks: deduped.length,
    sample: deduped.slice(0, 10).map((a, i) => ({
      index: i + 1,
      text: (a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 100),
      href: a.getAttribute('href')
    }))
  };
}
```

### I) Recording hash highlight (`#__recording_<id>`)
Purpose: visually highlight the referenced comment in thread feeds.

Expected selectors/state:
1. Hash formats:
- `#__recording_<id>`
- `#recording_<id>`
2. Primary recording target: `article#recording_<id>`
3. Fallback anchor target: `#__recording_<id>` then `closest("article.thread-entry.recording")`
4. Fallback data target: `article.thread-entry.recording[data-recording-id="<id>"]`
5. Highlight class: `.bcff-recording-highlight` on resolved article element.

Verification script:
```js
() => {
  const hash = (location.hash || '').replace(/^#/, '');
  const match = hash.match(/^__recording_(\d+)$/) || hash.match(/^recording_(\d+)$/);
  const id = match ? match[1] : null;
  const direct = id ? document.getElementById(`recording_${id}`) : null;
  const anchor = id ? document.getElementById(`__recording_${id}`) : null;
  const viaAnchor = anchor ? anchor.closest('article.thread-entry.recording') : null;
  const viaData = id ? document.querySelector(`article.thread-entry.recording[data-recording-id=\"${id}\"]`) : null;
  const target = direct || viaAnchor || viaData;

  return {
    path: location.pathname,
    hash: location.hash,
    recordingId: id,
    foundDirect: !!direct,
    foundViaAnchor: !!viaAnchor,
    foundViaData: !!viaData,
    hasTarget: !!target,
    highlighted: !!(target && target.classList.contains('bcff-recording-highlight'))
  };
}
```

### J) To-do set page (`/<id>/buckets/<bucketId>/todosets/<todosetId>`)
Purpose: label to-do task links first, then fallback to list links.

Expected selectors/state:
1. Page detection regex: `^/\\d+/buckets/\\d+/todosets/\\d+/?$`
2. To-do task candidates: `main span.checkbox__content > a[href*="/todos/"]`
3. To-do filter rules:
- visible only,
- exclude `.todo__note`, `.todo__comment`, `.comments-balloon`,
- exclude `/edit` links,
- non-empty text,
- dedupe by `/todos/<id>`.
4. To-do target element for label placement:
- closest `label.checkbox` (fallback to `li`, `article`, then link).
5. List fallback candidates: `main h3.todolist__title a.todolist__permalink[href*="/todolists/"]`
6. List filter rules:
- visible only,
- non-empty text,
- dedupe by `href`.

Verification script:
```js
() => {
  const isTodoSetPath = /^\/\d+\/buckets\/\d+\/todosets\/\d+\/?$/.test(location.pathname);
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && s.display !== 'none' && s.visibility !== 'hidden';
  };

  const todoCandidates = Array.from(document.querySelectorAll('main span.checkbox__content > a[href*=\"/todos/\"]'))
    .filter((a) => visible(a))
    .filter((a) => !a.classList.contains('todo__note'))
    .filter((a) => !a.classList.contains('todo__comment'))
    .filter((a) => !a.classList.contains('comments-balloon'))
    .filter((a) => !(a.getAttribute('href') || '').includes('/edit'))
    .filter((a) => !!(a.textContent || '').trim());

  const seenTodo = new Set();
  const todoLinks = [];
  for (const a of todoCandidates) {
    const match = a.href.match(/\/todos\/(\d+)(?:[/?#]|$)/);
    if (!match) continue;
    if (seenTodo.has(match[1])) continue;
    seenTodo.add(match[1]);
    todoLinks.push(a);
  }

  const listCandidates = Array.from(document.querySelectorAll('main h3.todolist__title a.todolist__permalink[href*=\"/todolists/\"]'))
    .filter((a) => visible(a))
    .filter((a) => !!(a.textContent || '').trim());

  const seenList = new Set();
  const listLinks = [];
  for (const a of listCandidates) {
    if (seenList.has(a.href)) continue;
    seenList.add(a.href);
    listLinks.push(a);
  }

  return {
    path: location.pathname,
    isTodoSetPath,
    todoLinksCount: todoLinks.length,
    todoSample: todoLinks.slice(0, 10).map((a, i) => ({ index: i + 1, text: (a.textContent || '').trim(), href: a.getAttribute('href') })),
    listLinksCount: listLinks.length,
    listSample: listLinks.slice(0, 10).map((a, i) => ({ index: i + 1, text: (a.textContent || '').trim(), href: a.getAttribute('href') }))
  };
}
```

### K) My assignments page (`/<id>/my/assignments`)
Purpose: label assignment tabs and assignment item links.

Expected selectors/state:
1. Page detection regex: `^/\\d+/my/assignments/?$`
2. Tabs: `main .tabs a.tabs__item[href]`
3. Tab filter rules:
- visible only,
- non-empty text,
- dedupe by `href`.
4. Assignment items source: `main a[href]`
5. Assignment item filter rules:
- visible only,
- exclude links inside `.tabs`,
- exclude `.todo__note`, `.todo__comment`, `.comments-balloon`, `.todo__unassigned-unscheduled`,
- exclude `/accountability_form/` and `/my/assignments/completed`,
- exclude calendar/scheduling context links (`schedule=true`, `.todo__schedule`, `description*=\"change the schedule\"`, date-text links, links near calendar icon),
- exclude text-only utility labels (`Note`, `Assign/Schedule…`),
- non-empty text,
- dedupe by `href`.
6. Label order:
- tabs first,
- assignment item links second.

Verification script:
```js
() => {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && s.display !== 'none' && s.visibility !== 'hidden';
  };

  const tabs = Array.from(document.querySelectorAll('main .tabs a.tabs__item[href]'))
    .filter((a) => visible(a))
    .filter((a) => !!(a.textContent || '').trim());

  const items = Array.from(document.querySelectorAll('main a[href]'))
    .filter((a) => visible(a))
    .filter((a) => !a.closest('.tabs'))
    .filter((a) => !a.classList.contains('todo__note'))
    .filter((a) => !a.classList.contains('todo__comment'))
    .filter((a) => !a.classList.contains('comments-balloon'))
    .filter((a) => !a.classList.contains('todo__unassigned-unscheduled'))
    .filter((a) => !a.classList.contains('todo__schedule'))
    .filter((a) => !(a.getAttribute('href') || '').includes('/accountability_form/'))
    .filter((a) => !(a.getAttribute('href') || '').includes('/my/assignments/completed'))
    .filter((a) => !(a.getAttribute('href') || '').includes('schedule=true'))
    .filter((a) => !((a.previousElementSibling && (a.previousElementSibling.className || '').toLowerCase().includes('calendar'))))
    .filter((a) => !((a.getAttribute('description') || '').toLowerCase().includes('change the schedule')))
    .filter((a) => {
      const text = (a.textContent || '').trim();
      if (!text || text === 'Note' || text === 'Assign/Schedule…') return false;
      if (/^(mon|tue|wed|thu|fri|sat|sun),?\\s+[a-z]{3}\\s+\\d{1,2}$/i.test(text)) return false;
      if (/^[a-z]{3}\\s+\\d{1,2},\\s+\\d{4}$/i.test(text)) return false;
      return true;
    });

  const dedupe = (list) => {
    const seen = new Set();
    const out = [];
    for (const el of list) {
      if (seen.has(el.href)) continue;
      seen.add(el.href);
      out.push(el);
    }
    return out;
  };

  const dedupedTabs = dedupe(tabs);
  const dedupedItems = dedupe(items);
  return {
    path: location.pathname,
    isAssignmentsPath: /^\/\\d+\/my\/assignments\/?$/.test(location.pathname),
    tabsCount: dedupedTabs.length,
    tabsSample: dedupedTabs.slice(0, 5).map((a, i) => ({ index: i + 1, text: (a.textContent || '').trim(), href: a.getAttribute('href') })),
    itemsCount: dedupedItems.length,
    itemsSample: dedupedItems.slice(0, 10).map((a, i) => ({ index: i + 1, text: (a.textContent || '').trim().slice(0, 100), href: a.getAttribute('href') }))
  };
}
```

## Mapping Rules: MCP Result -> Code Selector

When a selector fails, update the matching function in `./content-script.js`:
1. Readings selectors:
- `getPrimaryLinkFromArticle`
- `findMarkAsReadButton`
2. Projects home selectors:
- `getVisibleProjectLinks`
- `closeOpenProjectsStack`
3. Project details selectors:
- `getVisibleProjectToolLinks`
4. Perma-toolbar selectors:
- `getVisiblePermaToolbar`
- `getToolbarToggle`
- `getToolbarContent`
- `getVisibleToolbarMenuItems`
- `openToolbarMenu`
- `closeToolbarMenu`
5. Breadcrumb selectors:
- `getBreadcrumbLinks`
- `openBreadcrumbByDigit`
6. Kanban selectors:
- `isKanbanBoardPage`
- `isKanbanColumnPage`
- `getVisibleKanbanColumnLinks`
- `getVisibleKanbanCardLinks`
7. Bookmarks selectors:
- `isMyBookmarksPage`
- `getVisibleBookmarkLinks`
8. Recording hash highlight selectors:
- `getRecordingIdFromHash`
- `findRecordingElementById`
- `applyRecordingHashHighlight`
9. To-do set selectors:
- `isTodoSetPage`
- `getVisibleTodoSetTodoLinks`
- `getVisibleTodoSetListLinks`
10. Assignments selectors:
- `isMyAssignmentsPage`
- `getVisibleAssignmentsTabs`
- `getVisibleAssignmentsItemLinks`
11. Jump menu suspension:
- `isNativeJumpMenuOpen`

## Update Workflow

1. Run MCP checks on all target pages.
2. Collect failures only (zero matches, wrong element types, wrong area).
3. Patch selectors in `content-script.js` minimally.
4. Re-run MCP checks until all sections pass.
5. Run syntax check:
```bash
node --check ./content-script.js
```
6. Update `./README.md` if behavior/coverage changed.
7. If any selector was added/changed/removed in `./content-script.js`, update this skill in the same change (mandatory, no exceptions):
- add or revise selector entries in section A/B/C/D,
- update the matching verification script,
- update the mapping rules to the correct function name.

## Stability Rules

1. Prefer semantic class selectors (`.card__link`, `.action-sheet__action`) over deep DOM chains.
2. Keep fallback selectors for critical controls (menu open/close buttons).
3. Scope selectors by page type to avoid cross-page collisions.
4. Deduplicate by URL (`href`) when multiple clones render the same target.
5. Keep menu items highest priority while menu is open.

## Definition of Done

Consider selector maintenance complete only when:
1. Every page section A-G returns non-empty expected targets.
2. Hotkeys behavior matches mapping on each page:
- Readings: digits open notifications, mark-as-read still works.
- Projects Home: digits open project/stack; opened stack is closable by `Esc`.
- Project Details: digits map to the 8 tool blocks.
- Perma-toolbar: `q` opens, digits select menu items, `Esc` closes.
- Breadcrumbs: `b` + digit opens corresponding breadcrumb link.
- Kanban: board digits open columns; column page digits open cards.
- Bookmarks: digits open bookmark links on `/my/bookmarks`.
- Recording hash: opening URL with `#__recording_<id>` highlights the referenced comment card.
- To-do set: digits open visible to-do tasks first; if none are visible, digits open list titles.
- My assignments: digits label tabs first, then visible assignment item links.
- Jump menu: while `cmd+j` menu is open, extension hotkeys stay inactive.
3. Script passes `node --check`.
4. `./skills/basecamp-selector-maintenance/SKILL.md` is updated in the same change whenever selector logic was changed.
