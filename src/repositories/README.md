# `src/repositories`

Shared **data-access helpers**: Supabase error → `AppError` mapping, pagination helpers, transaction/RPC wrappers. Feature repositories (in `src/features/<name>/repositories`) build on these. Repositories never contain business rules.

See [docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md).
