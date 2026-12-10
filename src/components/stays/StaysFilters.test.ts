import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUDGET_MAX, BUDGET_MIN, budgetToSlider, sliderToBudget } from './StaysFilters';

test('budget slider: empty URL value means the top end (any budget)', () => {
  assert.equal(budgetToSlider(''), BUDGET_MAX);
  assert.equal(sliderToBudget(BUDGET_MAX), '');
});

test('budget slider clamps outside values and round-trips inside ones', () => {
  assert.equal(budgetToSlider('1000'), BUDGET_MIN);
  assert.equal(budgetToSlider('60000'), BUDGET_MAX);
  assert.equal(sliderToBudget(budgetToSlider('8500')), '8500');
});
