import {test} from 'node:test';
import assert from 'node:assert/strict';
import {REGULAR_PROGRAMS,regularProgramStatus} from '../lib/regular-programs.ts';

test('Bomber stays pinned as a program reference while its verified winter break is respected',()=>{
  const bomber=REGULAR_PROGRAMS.find(program=>program.id==='bomber-pwyc')!;
  assert.equal(bomber.price,'Pay what you can');
  assert.equal(regularProgramStatus(bomber,Date.parse('2026-12-30T17:00:00Z')).onBreak,true);
  assert.equal(regularProgramStatus(bomber,Date.parse('2027-01-11T04:59:59Z')).onBreak,true);
  const afterBreak=regularProgramStatus(bomber,Date.parse('2027-01-11T05:00:00Z'));
  assert.equal(afterBreak.onBreak,false);
  assert.match(afterBreak.label,/Confirm/);
});

test('stale program schedules need reconfirming rather than claiming current hours',()=>{
  for(const program of REGULAR_PROGRAMS){
    const result=regularProgramStatus(program,Date.parse('2027-01-15T17:00:00Z'));
    assert.equal(result.fresh,false);assert.equal(result.onBreak,false);
    assert.equal(result.label,'Check the latest schedule');
  }
});
