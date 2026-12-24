import { afterAll, afterEach, beforeAll } from "vitest";
import { resetCommentFixtures } from "./handlers/comments";
import { server } from "./server";

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  server.resetHandlers();
  resetCommentFixtures();
});
afterAll(() => server.close());
