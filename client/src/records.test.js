import { fromApi, toApi } from './records';
test.each([
  ['everyday', [1, 2, 3, 4, 5, 6, 7]],
  ['weekdays', [1, 2, 3, 4, 7]],
  ['sunday', [7]],
  ['friday', [5]],
  ['saturday', [6]],
])('round trip for %s', (day, weekdays) => {
  const data = toApi('prayers', {
    name: 'מנחה',
    time: '15:00',
    days: [day],
    notes: 'חצר',
  });
  expect(data.weekdays).toEqual(weekdays);
  expect(data.location).toBe('חצר');
  expect(toApi('prayers', fromApi('prayers', data))).toEqual(data);
});
