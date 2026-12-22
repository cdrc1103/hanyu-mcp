// Run with: node --test tests/pinyin.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { pinyinSyllables, toneSpans } from "../pwa/pinyin.js";

// [hanzi, pinyin, expected "syllable+tone" list]
const CASES = [
  ["只能", "zhǐnéng", "zhǐ3 néng2"],
  ["西南", "xīnán", "xī1 nán2"],
  ["突然", "tūrán", "tū1 rán2"],
  ["南方", "nánfāng", "nán2 fāng1"],
  ["东北", "Dōngběi", "Dōng1 běi3"],
  ["兵马俑", "Bīngmǎyǒng", "Bīng1 mǎ3 yǒng3"],
  ["行李", "xíngli", "xíng2 li5"],
  ["太阳", "tàiyang", "tài4 yang5"],
  ["中央空调", "zhōngyāng kōngtiáo", "zhōng1 yāng1 kōng1 tiáo2"],
  ["集中供暖", "jízhōng gòngnuǎn", "jí2 zhōng1 gòng4 nuǎn3"],
  ["西安", "Xī'ān", "Xī1 ān1"],
  ["西安", "Xī’ān", "Xī1 ān1"],
  ["只能", "zhǐ néng", "zhǐ3 néng2"],
  ["四川", "Sìchuān", "Sì4 chuān1"],
  ["反感", "fǎngǎn", "fǎn3 gǎn3"],
  ["可爱", "kěài", "kě3 ài4"],
  ["女儿", "nǚér", "nǚ3 ér2"],
];

for (const [word, pinyin, expected] of CASES) {
  test(`${pinyin} splits into ${expected}`, () => {
    const syllables = pinyinSyllables(pinyin, [...word].length);
    assert.equal(syllables?.map((s) => s.text + s.tone).join(" "), expected);
    assert.deepEqual(
      toneSpans(word, pinyin).map((s) => s.tone),
      syllables.map((s) => s.tone)
    );
  });
}

test("separators are preserved", () => {
  assert.deepEqual(
    pinyinSyllables("Xī'ān", 2).map((s) => s.sep),
    ["", "'"]
  );
});

test("tone numbers are never used for colouring", () => {
  assert.equal(pinyinSyllables("zhi3neng2", 2), null);
  assert.equal(toneSpans("只能", "zhi3 neng2"), null);
});
