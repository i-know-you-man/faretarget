# Current Task Spec

- **Task ID / Name:** fix-admin-blog-react-error-310-hooks-order
- **Domain / Context:** coding-logic
- **Context File to Read:** `.agent-tasks/context/coding-logic.md`

## 1. Goal
Fix `Minified React error #310` ("Rendered more hooks than during the previous render" at `useEffect`) occurring on `/admin/blog` after adding the Breadcrumb Switcher Dropdown.

## 2. Target Files
- Locate and inspect the `/admin/blog` page component and its Top Bar / Breadcrumb Switcher component.

## 3. Exact Changes
- **Fix Rules of Hooks Violation (`Error #310`):**
  - Move ALL React Hooks (`useState`, `useRef`, `useEffect`, `useMemo`, `useCallback` — especially the `useEffect` added for the Breadcrumb Dropdown outside-click / `Escape` listener) to the **top level** of the component, strictly **BEFORE** any conditional `if (...) return ...` statements (such as auth checks, loading spinners, or empty-state early returns).
  - Verify that no Hooks are called inside `if` blocks, loops, nested functions, or after any early `return` across `/admin/blog` and its child components.
  - Ensure the `useEffect` for the Breadcrumb Dropdown safely checks `if (!isDropdownOpen) return;` *inside* the effect callback rather than conditionally calling the hook itself.

## 4. Do Not Touch
- Do NOT change the Breadcrumb Switcher UI design, button ordering, Mobile icon-only layout, Supabase queries, or any other admin tabs.

## 5. Verification
- [ ] All React Hooks in `/admin/blog` and its Top Bar component are declared unconditionally at the top of the component before any `return` statement.
- [ ] Loading `/admin/blog` (from unauthenticated/loading state through full render) produces zero React errors (`#310`) in the browser console.
- [ ] Breadcrumb Switcher Dropdown still opens and closes cleanly on outside click and `Escape`.
- [ ] Build / Lint passes with zero errors (`npm run build` / `npm run lint`).

## 6. Execution Rule
**Mandatory:** Before editing any file, summarize your understanding, implementation plan, and the list of code and `.md` files to be modified, and wait for user approval. If the user replies with "Approve & Deploy" (or "Approve, Backup & Deploy"), proceed to implement, validate (`npm run build` / `npm run lint`), back up to GitHub (if requested, verifying zero `.env` leaks), and deploy directly to Cloudflare.
