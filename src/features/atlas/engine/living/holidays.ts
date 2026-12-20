const istOffset = 19800000;
function dates(year: number, days: number[]) {
  return days.map(
    (day) => Date.UTC(year, Math.floor(day / 100) - 1, day % 100) - istOffset,
  );
}

const holidays = new Set([
  ...dates(
    2026,
    [
      115, 126, 319, 321, 331, 403, 414, 420, 501, 528, 626, 815, 826, 914,
      1002, 1020, 1021, 1110, 1127, 1225,
    ],
  ),
  ...dates(
    2027,
    [
      115, 126, 306, 310, 326, 407, 414, 501, 517, 616, 904, 929, 1002, 1015,
      1028, 1030, 1101, 1116,
    ],
  ),
]);

export function isHoliday(ms: number) {
  return holidays.has(
    Math.floor((ms + istOffset) / 86400000) * 86400000 - istOffset,
  );
}
