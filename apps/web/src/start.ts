import { createCsrfMiddleware, createMiddleware, createStart } from "@tanstack/react-start";
import { applyResponseHeaders } from "./lib/response-headers";

const responsePolicy = createMiddleware().server(async ({ request, next }) => {
  const result = await next();
  return { ...result, response: applyResponseHeaders(request, result.response) };
});

export const startInstance = createStart(() => ({
  requestMiddleware: [
    responsePolicy,
    createCsrfMiddleware({ filter: ({ handlerType }) => handlerType === "serverFn" }),
  ],
}));
