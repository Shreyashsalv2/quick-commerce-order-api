'use strict';

const { MinHeap, kSmallest } = require('../src/lib/minheap');

describe('MinHeap', () => {
  test('pops values in ascending order', () => {
    const h = new MinHeap([5, 3, 8, 1, 9, 2]);
    const out = [];
    while (h.size) out.push(h.pop());
    expect(out).toEqual([1, 2, 3, 5, 8, 9]);
  });

  test('push keeps the minimum on top', () => {
    const h = new MinHeap();
    [7, 4, 6, 1, 3].forEach((x) => h.push(x));
    expect(h.peek()).toBe(1);
    expect(h.size).toBe(5);
  });

  test('pop on an empty heap returns undefined', () => {
    expect(new MinHeap().pop()).toBeUndefined();
  });

  test('matches a full sort on random input', () => {
    const values = Array.from({ length: 500 }, (_, i) => (i * 7919) % 1009);
    const h = new MinHeap(values);
    const out = [];
    while (h.size) out.push(h.pop());
    expect(out).toEqual([...values].sort((a, b) => a - b));
  });

  test('kSmallest uses the key function and does not mutate input', () => {
    const items = [{ d: 3 }, { d: 1 }, { d: 2 }, { d: 0.5 }];
    expect(kSmallest(items, 2, (x) => x.d)).toEqual([{ d: 0.5 }, { d: 1 }]);
    expect(items.map((x) => x.d)).toEqual([3, 1, 2, 0.5]);
  });

  test('kSmallest with k larger than the input returns everything', () => {
    expect(kSmallest([2, 1], 5, (x) => x)).toEqual([1, 2]);
  });
});
