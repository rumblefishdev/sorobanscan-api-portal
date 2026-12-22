import type { OpenApiDocument } from "../../prices/docs/openapi";

/**
 * A short document in place of the facilitator's own, which these tests don't reach: only what they
 * look for on the page.
 */
export const X402_FIXTURE: OpenApiDocument = {
  openapi: "3.1.0",
  info: { title: "Fixture facilitator", version: "9.9.9", description: "A fixture." },
  servers: [{ url: "https://facilitator.example" }],
  tags: [
    { name: "payments", description: "Payments" },
    { name: "ops", description: "Operational endpoints" },
  ],
  paths: {
    "/verify": {
      post: {
        tags: ["payments"],
        summary: "Check a payment.",
        // No key, or one: the facilitator asks for a key by the network in the body.
        security: [{}, { api_key: [] }],
        responses: { "200": { description: "The verdict" } },
      },
    },
    "/settle": {
      post: {
        tags: ["payments"],
        summary: "Settle a payment.",
        security: [{}, { api_key: [] }],
        responses: { "200": { description: "The settlement" } },
      },
    },
    "/health": {
      get: {
        tags: ["ops"],
        summary: "Liveness probe.",
        security: [{}],
        responses: { "200": { description: "Alive" } },
      },
    },
  },
  components: {
    securitySchemes: {
      api_key: {
        type: "http",
        scheme: "bearer",
        description: "The seller's API key, required on `stellar:testnet` and `stellar:pubnet`.",
      },
    },
  },
};
