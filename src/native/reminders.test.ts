import { describe, expect, it } from 'vitest';
import planJson from '../../public/plans/teacher-m1-2570.json';
import type { PlanFile } from '../plan/planSchema';
import { defaultSettings } from '../db/defaults';
import { buildReminders } from './reminders';

const plan = planJson as unknown as PlanFile;
const settings = { ...defaultSettings('2026-11-09'), examDate: '2027-03-27', restWeekdays: [0], reminderTime: '18:30', notifyDaily: true, examName: 'สอบเข้า ม.1' };
const morning = (d: string) => new Date(`${d}T08:00:00`);

describe('buildReminders', () => {
  it('daily plan reminders for 30 days at the chosen time, skipping Sundays', () => {
    const r = buildReminders(settings, plan, '2026-12-07', morning('2026-12-07'));
    const daily = r.filter((x) => x.id % 10 === 1);
    expect(daily[0].at).toEqual(new Date('2026-12-07T18:30:00'));
    expect(daily[0].body).toBe('วันนี้: คณิตศาสตร์ · บทที่ 5 ทศนิยม · 15 ข้อ · ⏱23′');
    expect(daily.some((x) => x.at.getDay() === 0)).toBe(false); // Sundays have nothing planned
    expect(daily.every((x) => x.at < new Date('2027-01-06T00:00:00'))).toBe(true);
    expect(daily.find((x) => x.at.toDateString() === new Date('2026-12-12T00:00').toDateString())!.body).toContain('ทวนสะสม + ถามข้อสงสัย');
  });

  it('skips times already past today', () => {
    const r = buildReminders(settings, plan, '2026-12-07', new Date('2026-12-07T19:00:00'));
    expect(r[0].at > new Date('2026-12-07T19:00:00')).toBe(true);
  });

  it('adds evening-before reminders for mock exams and the exam', () => {
    const r = buildReminders(settings, plan, '2027-02-01', morning('2027-02-01'));
    const eve = r.find((x) => x.id === 202702052);
    expect(eve).toMatchObject({ body: expect.stringContaining('พรุ่งนี้สอบจำลองครั้งที่ 1') });
    expect(eve!.at).toEqual(new Date('2027-02-05T20:00:00'));
    const examEve = buildReminders(settings, plan, '2027-03-10', morning('2027-03-10')).find((x) => x.id === 202703262);
    expect(examEve!.body).toContain('พรุ่งนี้สอบเข้า ม.1');
  });

  it('stops at the exam and works without a plan', () => {
    const r = buildReminders(settings, plan, '2027-03-20', morning('2027-03-20'));
    expect(r.every((x) => x.at < new Date('2027-03-27T00:00:00'))).toBe(true);
    const auto = buildReminders({ ...settings, restWeekdays: [0, 6] }, null, '2026-12-07', morning('2026-12-07'));
    expect(auto[0].body).toBe('ทำโจทย์ตามโควต้าวันนี้ แล้วทวนข้อที่ถึงกำหนด');
    expect(auto.filter((x) => x.id % 10 === 1).some((x) => x.at.getDay() === 6)).toBe(false);
  });

  it('ids are unique and fit in 32 bits', () => {
    const r = buildReminders(settings, plan, '2026-11-09', morning('2026-11-09'));
    expect(new Set(r.map((x) => x.id)).size).toBe(r.length);
    expect(r.every((x) => x.id < 2 ** 31)).toBe(true);
  });
});
