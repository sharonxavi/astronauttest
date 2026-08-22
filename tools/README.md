# tools/

## dev-capture-route.ts.stash

A development-only frame-capture endpoint, kept out of `app/` so the site can
build as a pure static export (route handlers are not allowed with
`output: "export"`).

Restore it when you need to grab rendered frames locally:

```bash
mkdir -p app/api/dev-capture
cp tools/dev-capture-route.ts.stash app/api/dev-capture/route.ts
```

Remove `app/api/` again before building for deploy.
