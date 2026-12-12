import { strict as assert } from "node:assert";
import { test } from "node:test";
import { mitjanaRubrica, nivellRubricaValid, notaRubricaSobre10 } from "./rubriques.ts";

test("rubric scores accept zero and decimals between 0 and 4", () => {
  for (const value of ["0", "0.5", ".25", "3.75", "4", "4.00"]) {
    assert.equal(nivellRubricaValid(value), true, value);
  }
  for (const value of ["", "-1", "4.01", "5", "1.234", "NaN", "1e0"]) {
    assert.equal(nivellRubricaValid(value), false, value);
  }
});

test("weighted averages include zero and decimal scores", () => {
  const mitjana = mitjanaRubrica([{ pes: 40, nivell: 0 }, { pes: 60, nivell: 2.5 }]);
  assert.equal(mitjana, 1.5);
  assert.equal(notaRubricaSobre10(mitjana), 3.75);
  assert.equal(mitjanaRubrica([{ pes: 100, nivell: null }]), null);
});
