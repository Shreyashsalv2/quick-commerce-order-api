'use strict';

// Small API explorer served at "/". Plain HTML + fetch, no build step.
module.exports = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Quick-Commerce Order API</title>
<style>
  :root { --bg:#0f1115; --card:#171a21; --line:#262b36; --text:#e7e9ee; --muted:#9aa3b2; --accent:#4f8cff; --ok:#3ecf8e; --err:#ff6b6b; }
  * { box-sizing: border-box; }
  body { margin:0; font:15px/1.5 system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background:var(--bg); color:var(--text); }
  main { max-width:1100px; margin:0 auto; padding:28px 20px 60px; }
  h1 { margin:0 0 4px; font-size:26px; }
  p.lead { margin:0 0 22px; color:var(--muted); }
  .grid { display:grid; grid-template-columns: 1fr 1fr; gap:16px; }
  @media (max-width: 800px) { .grid { grid-template-columns: 1fr; } }
  .card { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:16px; }
  .card h2 { margin:0 0 10px; font-size:15px; letter-spacing:.02em; color:var(--muted); text-transform:uppercase; }
  label { display:block; font-size:13px; color:var(--muted); margin:8px 0 4px; }
  input, select { width:100%; padding:8px 10px; border-radius:8px; border:1px solid var(--line); background:#0c0e12; color:var(--text); }
  .row { display:flex; gap:8px; } .row > * { flex:1; }
  button { margin-top:10px; padding:8px 12px; border-radius:8px; border:0; background:var(--accent); color:#fff; font-weight:600; cursor:pointer; }
  button.ghost { background:transparent; border:1px solid var(--line); color:var(--text); }
  pre { margin:0; padding:14px; background:#0c0e12; border:1px solid var(--line); border-radius:10px; overflow:auto; max-height:520px; font-size:12.5px; }
  .status { font-weight:600; margin-bottom:8px; } .status.ok { color:var(--ok); } .status.err { color:var(--err); }
  code { color:#c3d3ff; }
  footer { margin-top:26px; color:var(--muted); font-size:13px; }
  a { color:var(--accent); }
</style>
</head>
<body>
<main>
  <h1>Quick-Commerce Order API</h1>
  <p class="lead">Node.js + Express + MongoDB. Catalog, carts, oversell-safe orders and nearest dark-store ETA. This demo runs on a seeded in-memory store that resets on cold start.</p>
  <div class="grid">
    <div>
      <div class="card">
        <h2>1 · Browse catalog</h2>
        <div class="row">
          <div><label>Category</label><select id="cat"><option value="">any</option><option>baby-food</option><option>diapers</option><option>bath-care</option><option>toys</option><option>books</option><option>feeding</option></select></div>
          <div><label>Age group</label><select id="age"><option value="">any</option><option>0-6m</option><option>6-12m</option><option>1-3y</option><option>3-5y</option><option>5-8y</option></select></div>
        </div>
        <label>Search</label><input id="q" placeholder="e.g. diaper">
        <button onclick="listProducts()">GET /products</button>
      </div>
      <div class="card" style="margin-top:16px">
        <h2>2 · Cart</h2>
        <button onclick="newCart()">POST /carts</button>
        <label>Cart id</label><input id="cart" placeholder="create a cart first">
        <div class="row">
          <div><label>Product id</label><input id="pid" value="p-sipper"></div>
          <div><label>Qty (0 removes)</label><input id="qty" type="number" value="1" min="0" max="20"></div>
        </div>
        <button onclick="setItem()">PUT /carts/:id/items</button>
      </div>
      <div class="card" style="margin-top:16px">
        <h2>3 · Order</h2>
        <div class="row">
          <div><label>Lat</label><input id="lat" value="28.4595"></div>
          <div><label>Lng</label><input id="lng" value="77.0266"></div>
        </div>
        <button onclick="nearest()" class="ghost">GET /stores/nearest</button>
        <button onclick="placeOrder()">POST /orders</button>
        <label>Order id</label><input id="order" placeholder="place an order first">
        <button onclick="cancelOrder()" class="ghost">POST /orders/:id/cancel</button>
        <button onclick="call('POST','/demo/reset')" class="ghost">Reset demo data</button>
      </div>
    </div>
    <div class="card">
      <h2>Response</h2>
      <div id="status" class="status">Pick an action on the left.</div>
      <pre id="out">{}</pre>
    </div>
  </div>
  <footer>Tip: <code>p-sipper</code> has 1 unit in stock. Order it once, then add it to a new cart: you get <code>409 OUT_OF_STOCK</code>.
  · <a href="/health">/health</a></footer>
</main>
<script>
  const $ = (id) => document.getElementById(id);
  async function call(method, path, body) {
    const res = await fetch(path, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({}));
    $('status').textContent = method + ' ' + path + ' → ' + res.status;
    $('status').className = 'status ' + (res.ok ? 'ok' : 'err');
    $('out').textContent = JSON.stringify(data, null, 2);
    return { res, data };
  }
  function listProducts() {
    const p = new URLSearchParams();
    if ($('cat').value) p.set('category', $('cat').value);
    if ($('age').value) p.set('ageGroup', $('age').value);
    if ($('q').value) p.set('q', $('q').value);
    call('GET', '/products' + (p.toString() ? '?' + p : ''));
  }
  async function newCart() { const { data } = await call('POST', '/carts'); if (data.id) $('cart').value = data.id; }
  function setItem() { call('PUT', '/carts/' + encodeURIComponent($('cart').value) + '/items', { productId: $('pid').value, qty: Number($('qty').value) }); }
  function nearest() { call('GET', '/stores/nearest?lat=' + $('lat').value + '&lng=' + $('lng').value); }
  async function placeOrder() {
    const { data } = await call('POST', '/orders', { cartId: $('cart').value, lat: Number($('lat').value), lng: Number($('lng').value) });
    if (data.id) $('order').value = data.id;
  }
  function cancelOrder() { call('POST', '/orders/' + encodeURIComponent($('order').value) + '/cancel'); }
</script>
</body>
</html>`;
