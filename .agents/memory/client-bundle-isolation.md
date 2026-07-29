---
name: Client bundle isolation for server-only modules
description: Why src/backend/* modules that import fs/path cannot be imported from src/components/*
---

# Client bundle isolation

`src/backend/*.ts` modules routinely import Node-only APIs (`fs`, `path`, `crypto`). When Vite tries to bundle them into a browser component, it raises "module does not provide export named X" — Vite refuses to resolve the import because the source file has a Node-side dependency Vite can't shim.

**Why:** the AdminPanel component tried `import { TIERS, TierConfig } from "../backend/user_store"` and failed with 86 errors per second of repeated reimports until I inlined the constants.

**How to apply:** for any pure data (constants, enum-like records, tier configs, palette tokens) that both server and client need, define them inline in the client component file rather than importing from `src/backend/*`. The duplication cost is low; the import-graph cost is high.
