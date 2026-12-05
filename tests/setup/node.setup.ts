// `server-only` throws outside a React Server environment; integration tests
// call server modules (repositories, database drivers) directly.
vi.mock("server-only", () => ({}));
