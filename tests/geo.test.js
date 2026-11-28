'use strict';

const { haversineKm, etaMinutes } = require('../src/lib/geo');

describe('geo', () => {
  test('distance from a point to itself is zero', () => {
    expect(haversineKm({ lat: 28.5, lng: 77.1 }, { lat: 28.5, lng: 77.1 })).toBe(0);
  });

  test('Delhi to Mumbai is about 1150 km', () => {
    const d = haversineKm({ lat: 28.6139, lng: 77.209 }, { lat: 19.076, lng: 72.8777 });
    expect(d).toBeGreaterThan(1130);
    expect(d).toBeLessThan(1170);
  });

  test('one degree of latitude is about 111 km', () => {
    expect(haversineKm({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeCloseTo(111.19, 1);
  });

  test('ETA adds picking time to riding time and rounds up', () => {
    expect(etaMinutes(0)).toBe(4);
    expect(etaMinutes(5)).toBe(19); // 4 + 15
    expect(etaMinutes(1)).toBe(7); // 4 + 3
    expect(etaMinutes(1.01)).toBe(8);
  });
});
