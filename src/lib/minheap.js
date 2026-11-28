'use strict';

/**
 * Binary min-heap keyed by a numeric score.
 * push / pop are O(log n); building from an array is O(n).
 */
class MinHeap {
  constructor(items = [], key = (x) => x) {
    this.key = key;
    this.data = items.slice();
    for (let i = (this.data.length >> 1) - 1; i >= 0; i--) this.#down(i);
  }

  get size() {
    return this.data.length;
  }

  peek() {
    return this.data[0];
  }

  push(item) {
    this.data.push(item);
    this.#up(this.data.length - 1);
  }

  pop() {
    if (this.data.length === 0) return undefined;
    const top = this.data[0];
    const last = this.data.pop();
    if (this.data.length > 0) {
      this.data[0] = last;
      this.#down(0);
    }
    return top;
  }

  #up(i) {
    const { data, key } = this;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (key(data[i]) >= key(data[parent])) break;
      [data[i], data[parent]] = [data[parent], data[i]];
      i = parent;
    }
  }

  #down(i) {
    const { data, key } = this;
    const n = data.length;
    for (;;) {
      const l = 2 * i + 1;
      const r = l + 1;
      let smallest = i;
      if (l < n && key(data[l]) < key(data[smallest])) smallest = l;
      if (r < n && key(data[r]) < key(data[smallest])) smallest = r;
      if (smallest === i) return;
      [data[i], data[smallest]] = [data[smallest], data[i]];
      i = smallest;
    }
  }
}

/** Return the k smallest items by key, in ascending order. */
function kSmallest(items, k, key) {
  const heap = new MinHeap(items, key);
  const out = [];
  while (out.length < k && heap.size > 0) out.push(heap.pop());
  return out;
}

module.exports = { MinHeap, kSmallest };
