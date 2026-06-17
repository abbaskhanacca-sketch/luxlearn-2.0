import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(join(ROOT, 'src/data/data.json'), 'utf8'));

test('all flashcards include approved sentence candidates', () => {
  assert.equal(data.vocabulary.length, 475);

  for (const card of data.vocabulary) {
    assert.equal(typeof card.sentence?.lb, 'string', `${card.id}: missing Luxembourgish sentence`);
    assert.equal(typeof card.sentence?.en, 'string', `${card.id}: missing English sentence`);
    assert.ok(card.sentence.lb.trim().length > 0, `${card.id}: empty Luxembourgish sentence`);
    assert.ok(card.sentence.en.trim().length > 0, `${card.id}: empty English sentence`);
  }
});

test('approved sentence fixtures include representative chapters', () => {
  const byId = new Map(data.vocabulary.map((card) => [card.id, card]));

  assert.deepEqual(byId.get(1).sentence, {
    lb: 'Jo, ech sinn prett.',
    en: 'Yes, I am ready.',
  });
  assert.deepEqual(byId.get(58).sentence, {
    lb: 'Ech kommen aus Däitschland.',
    en: 'I come from Germany.',
  });
  assert.deepEqual(byId.get(165).sentence, {
    lb: 'Dat ass bëlleg.',
    en: 'That is cheap.',
  });
  assert.deepEqual(byId.get(357).sentence, {
    lb: 'Ech stinn op.',
    en: 'I get up.',
  });
  assert.deepEqual(byId.get(426).sentence, {
    lb: 'Ech kache Gromperen.',
    en: 'I cook potatoes.',
  });
});

test('generated placeholder sentence patterns are not present', () => {
  const rejectedPatterns = [
    /Ech kommen aus Tom\./,
    /Dat kascht Tom\./,
    /Ech hätt gär Tom\./,
    /Et ass Tom\./,
    /Meng Nummer ass Tom\./,
    /Ech schaffen Tom\./,
    /Ech hunn bëlleg\./,
    /Ech hunn deier\./,
    /Ech opstoen\./,
    /Ech sech /,
    /Ech Vëlo fueren gären\./,
    /Ech ginn an all Dag\./,
  ];

  for (const card of data.vocabulary) {
    for (const pattern of rejectedPatterns) {
      assert.ok(!pattern.test(card.sentence.lb), `${card.id}: rejected sentence pattern ${pattern}`);
    }
  }
});

test('known source-card cleanup stays fixed', () => {
  const byId = new Map(data.vocabulary.map((card) => [card.id, card]));

  assert.equal(byId.get(150).luxembourgish, 'eenanzwanzeg');
  assert.equal(byId.get(151).luxembourgish, 'drësseg');
  assert.equal(byId.get(280).english, 'snow');
  assert.equal(byId.get(280).luxembourgish, 'de Schnéi');
  assert.equal(byId.get(282).luxembourgish, "d'Hëtzt / waarm / ganz waarm");
  assert.equal(byId.get(371).english, 'rarely');
  assert.equal(byId.get(424).luxembourgish, 'Wéini léiers du Lëtzebuergesch?');
  assert.equal(byId.get(425).english, 'I learn Luxembourgish in the afternoon.');
  assert.equal(byId.get(425).luxembourgish, 'Ech léiere Lëtzebuergesch nomëttes.');
  assert.equal(byId.get(443).luxembourgish, 'de Béier');
  assert.equal(byId.get(443).sentence.en, 'I would like a beer.');
  assert.equal(byId.get(453).luxembourgish, 'de Kilo');
});
