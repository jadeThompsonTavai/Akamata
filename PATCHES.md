# Wiring the import and export into your existing files

The zip adds new files only, so nothing of yours is overwritten. Make these small edits by hand.

## 1. src/App.jsx

Add with the other imports:

    import ImportContent from './pages/ImportContent'

Add with the other admin routes:

    <Route path="/admin/import" element={<AdminOnly><ImportContent /></AdminOnly>} />

## 2. src/pages/Admin.jsx

Add with the other imports:

    import ExportButton from '../components/ExportButton'

Add an Import button next to the Pathways and Requests buttons at the top:

    <Link className="btn" to="/admin/import">Import</Link>{' '}

In each guide's row, right after the Edit link, add:

    <ExportButton kind="module" id={m.id} title={m.title} />{' '}

## 3. src/pages/Pathways.jsx

Add with the other imports:

    import ExportButton from '../components/ExportButton'

In each pathway's row, right after the Edit link, add:

    <ExportButton kind="pathway" id={p.id} title={p.title} />{' '}
