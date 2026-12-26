# Tasks & Verification Checklist: U09

- [x] Create branch `feat/10-mcp-server` from `develop`.
- [x] Author `specs/units/U09-mcp-server/{spec,plan,tasks}.md`.
- [x] Install `@modelcontextprotocol/sdk`.
- [x] Implement `src/mcp/{tools,server,index}.ts` and wire `rolltape mcp` in `src/cli/index.ts`.
- [x] Write `test/mcp.test.ts` over `InMemoryTransport`.
- [x] Verify `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
- [ ] Open PR (`Closes #10`), wait for green `ci`, squash-merge into `develop`.
