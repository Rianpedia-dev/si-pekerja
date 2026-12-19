import { vi } from "vitest";

// Next.js "server-only" melempar error di luar RSC bundler; mock di Vitest
vi.mock("server-only", () => ({}));
