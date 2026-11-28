# Quick-Commerce Order API

[![CI](https://github.com/Shreyashsalv2/quick-commerce-order-api/actions/workflows/ci.yml/badge.svg)](https://github.com/Shreyashsalv2/quick-commerce-order-api/actions/workflows/ci.yml)

A Node.js + Express + MongoDB REST API for a quick-commerce store: product catalog, carts, orders that can never oversell stock, and the nearest dark store with a delivery ETA.

**Live demo:** https://quick-commerce-order-api.vercel.app (API explorer at `/`, seeded in-memory store that resets on cold start)

![API explorer](docs/screenshot.png)

## Features

- **Catalog**: list products filtered by category and age group, case-insensitive name search, pagination, create with validation.
- **Carts**: create a cart, set or remove item quantities; quantities are checked against live stock.
- **Oversell-safe orders**: each line reserves stock with a single conditional decrement (`stock >= qty`). If any line fails, the lines already reserved are put back and the cart reopens. A cart is claimed before checkout, so double-submitting it creates one order.
- **Cancel**: a placed order can be cancelled exactly once, and its stock goes back on the shelf.
- **Nearest dark store**: the k nearest stores to a customer (haversine distance) using a binary min-heap, with ETA and whether the address is inside the store's delivery radius. Orders to unserviceable locations are refused before any stock is touched.
- **API hygiene**: input validation with all problems listed, one JSON error shape with `code`, `message` and `requestId`, `X-Request-Id` on every response, health endpoint.

## Architecture

```
HTTP (Express 5)
  └─ src/app.js            routes, request IDs, validation, error handler
      ├─ src/services/     cart + order flow (claim cart → reserve lines → roll back on failure)
      │                    nearest stores (min-heap over haversine distances)
      └─ src/repo/         one interface, two implementations
          ├─ mongo.js      MongoDB: conditional updateOne for stock and status changes, indexes
          └─ memory.js     in-memory: same semantics, used for the demo and fast local tests
api/index.js               Vercel serverless entry (all paths rewrite here)
src/server.js              local server
```

Why conditional updates instead of transactions: every state change (`stock`, cart status, order status) touches one document, so a filtered `updateOne` is atomic on its own and works on a standalone `mongod` without a replica set. Multi-line orders get their all-or-nothing behaviour from compensation (releasing already-reserved lines).

Prices are integers in paise to avoid floating-point rounding.

## API

| Method | Path | What it does |
|---|---|---|
| GET | `/health` | Status and which store is active (`memory` or `mongo`) |
| GET | `/products?category=&ageGroup=&q=&limit=&skip=` | List / filter / search products |
| GET | `/products/:id` | One product |
| POST | `/products` | Create a product (`id, name, category, ageGroup, price, stock`) |
| POST | `/carts` | Create an empty cart |
| GET | `/carts/:id` | Read a cart |
| PUT | `/carts/:id/items` | Set `{ productId, qty }` (`qty: 0` removes) |
| POST | `/orders` | Place an order `{ cartId, lat?, lng? }` |
| GET | `/orders/:id` | Read an order |
| POST | `/orders/:id/cancel` | Cancel a placed order and release stock |
| GET | `/stores/nearest?lat=&lng=&k=` | k nearest dark stores with distance and ETA |
| POST | `/demo/reset` | Restore seed data (demo store only) |

Example:

```bash
B=https://quick-commerce-order-api.vercel.app
CART=$(curl -s -X POST $B/carts | jq -r .id)
curl -s -X PUT $B/carts/$CART/items -H 'content-type: application/json' -d '{"productId":"p-wipes","qty":2}'
curl -s -X POST $B/orders -H 'content-type: application/json' -d "{\"cartId\":\"$CART\",\"lat\":28.4595,\"lng\":77.0266}"
```

## Stack

Node.js 20+, Express 5, MongoDB Node.js driver 6, Jest + Supertest, GitHub Actions (MongoDB 7 service container), Vercel.

## Run locally

```bash
npm install
npm start                                   # in-memory demo store on http://localhost:3000
MONGODB_URI=mongodb://localhost:27017 npm start   # use MongoDB (seeds an empty database)
```

On Vercel, add `MONGODB_URI` (and optionally `MONGODB_DB`) under Project → Settings → Environment Variables to switch the deployment from the demo store to MongoDB.

## Tests

```bash
npm test                                    # in-memory repository
MONGODB_URI=mongodb://localhost:27017 npm test   # in-memory + MongoDB
```

The API and concurrency suites run once per repository, so both implementations must behave the same. CI runs everything against a real MongoDB 7 on Node 20 and 22. The concurrency tests fire 20 parallel orders at the last unit of a product (exactly one wins, stock ends at 0), 10 parallel HTTP orders at 6 units (6 succeed, 4 get `409`), and the same cart submitted twice at once (one order).

## License

MIT
