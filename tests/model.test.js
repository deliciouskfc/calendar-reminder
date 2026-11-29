const assert = require('assert');
const Model = require('../js/model.js');

const legacy = {
  events: [{
    id: 'e1', title: 'CSC考试', date: '2026-12-21',
    start: '09:00', end: '11:00', type: 'exam', location: 'TB 103', remind: 60
  }],
  courses: [{
    id: 'c1', name: 'CSC 1001-L02', weekday: 1, start: '10:30', end: '11:50',
    location: 'Teaching B Bldg 103', type: 'Lecture', instructor: 'T. LI', crn: '3318'
  }],
  savedAt: 1700000000000
};

const adopted = Model.adoptTimetable(legacy);
assert.strictEqual(JSON.stringify(adopted.events[0]), JSON.stringify(legacy.events[0]));
assert.strictEqual(adopted.courses[0].instructor, 'T. LI');
assert.strictEqual(adopted.courses[0].crn, '3318');
assert.strictEqual(Object.prototype.hasOwnProperty.call(adopted.events[0], 'notes'), false);
assert.strictEqual(Object.prototype.hasOwnProperty.call(adopted.events[0], 'allDay'), false);

const view = Model.presentEvent(adopted.events[0]);
assert.strictEqual(view.allDay, false);
assert.strictEqual(view.notes, '');
assert.strictEqual(view.type, 'exam');
assert.strictEqual(Model.timeLabel(view), '09:00 – 11:00');
assert.strictEqual(Object.prototype.hasOwnProperty.call(legacy.events[0], 'notes'), false);

const allDay = Model.buildEventRecord({
  title: '论文提纲', type: 'deadline', date: '2026-12-01', allDay: true, notes: '  带目录  '
});
assert.strictEqual(allDay.ok, true);
assert.strictEqual(allDay.record.allDay, true);
assert.strictEqual(allDay.record.start, '00:00');
assert.strictEqual(allDay.record.end, '23:59');
assert.strictEqual(allDay.record.notes, '带目录');
assert.ok(allDay.record.end > allDay.record.start);
assert.strictEqual(Model.timeLabel(Model.presentEvent(allDay.record)), '全天');

const point = Model.buildEventRecord({
  title: '退课截止', type: 'deadline', date: '2026-12-02', start: '17:00', end: ''
});
assert.strictEqual(point.ok, true);
assert.strictEqual(point.record.end, '17:00');
assert.strictEqual(Model.timeLabel(Model.presentEvent(point.record)), '17:00 截止');

const bad = Model.buildEventRecord({
  title: '讨论', type: 'event', date: '2026-12-03', start: '18:00', end: '18:00'
});
assert.strictEqual(bad.ok, false);

const course = Model.buildCoursePatch({
  name: 'MAT 1001', weekday: 2, start: '10:30', end: '12:20', location: 'C301', notes: '带计算器'
});
assert.strictEqual(course.ok, true);
assert.strictEqual(course.patch.type, undefined);
assert.strictEqual(course.patch.notes, '带计算器');

const merged = Object.assign({ id: 'c1', type: 'Tutorial', instructor: 'K. FANG', crn: '3035' }, course.patch);
assert.strictEqual(merged.type, 'Tutorial');
assert.strictEqual(merged.instructor, 'K. FANG');

const remind = Model.reminderDate(Model.presentEvent(allDay.record));
assert.strictEqual(remind.getHours(), 9);
assert.strictEqual(remind.getMinutes(), 0);

const sorted = [
  { allDay: false, start: '09:00' },
  { allDay: true, start: '00:00' },
  { allDay: false, start: '08:00' }
].sort(Model.compareEvents);
assert.strictEqual(sorted[0].allDay, true);
assert.strictEqual(sorted[1].start, '08:00');

assert.deepStrictEqual(Model.adoptTimetable(null), { events: [], courses: [] });
assert.deepStrictEqual(Model.adoptTimetable({ events: [null, 1], courses: 'x' }), { events: [], courses: [] });

console.log('model.test.js ok');
