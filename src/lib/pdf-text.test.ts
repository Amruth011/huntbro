import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { canReadText, cleanExtractedText } from "./pdf-text";

describe("resume text reading", () => {
  test("recognises PDFs and plain text, rejects Word files", () => {
    assert.equal(canReadText("CV.PDF"), "pdf");
    assert.equal(canReadText("notes.txt"), "text");
    assert.equal(canReadText("cv.docx"), null);
  });
  test("cleans spacing but keeps paragraphs", () => {
    assert.equal(cleanExtractedText("React   and  TypeScript \n\n\n\n Node"), "React and TypeScript\n\nNode");
  });
});
