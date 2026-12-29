import { http, HttpResponse } from "msw";

import type { CategoryList } from "@/lib/api/contracts";
import { env } from "@/lib/env";
import { buildCategoryList } from "@/mocks/factories/videos";

export const handlers = [
  // GET /categories — upstream seed plus the reserved test categories, ordered by name.
  http.get(`${env.API_URL}/categories`, () =>
    HttpResponse.json<CategoryList>({ items: buildCategoryList() })
  ),
];
