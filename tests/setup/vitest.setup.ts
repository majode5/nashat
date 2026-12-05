import "@testing-library/jest-dom/vitest";

// `server-only` throws when imported outside a React Server environment.
// Unit tests exercise server modules directly, so it is stubbed here.
vi.mock("server-only", () => ({}));
