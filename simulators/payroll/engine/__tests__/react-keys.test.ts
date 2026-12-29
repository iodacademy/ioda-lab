import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PAYROLL_ATTACHMENTS } from "../../data/attachments";
import { buildCalcStepKey, buildDocumentViewerKey } from "../../workspace";

describe("Unique React keys untuk CalcStepView & DocumentViewerModal", () => {
  it("memastikan seluruh 13 lampiran resmi memiliki key unik dan tidak bertabrakan dengan CalcStepView", () => {
    const viewerKeys = new Set<string>();
    const calcKeys = new Set<string>();

    for (const attachment of PAYROLL_ATTACHMENTS) {
      const viewerKey = buildDocumentViewerKey(attachment);
      const calcKey = buildCalcStepKey(attachment.caseId, attachment.ticketCode);

      assert.notEqual(
        viewerKey,
        calcKey,
        `Key modal dan langkah hitung tidak boleh sama untuk ${attachment.caseId}:${attachment.ticketCode}`
      );
      assert.equal(
        viewerKeys.has(viewerKey),
        false,
        `Duplicate DocumentViewerModal key: ${viewerKey}`
      );
      assert.equal(
        calcKeys.has(calcKey),
        false,
        `Duplicate CalcStepView key: ${calcKey}`
      );
      viewerKeys.add(viewerKey);
      calcKeys.add(calcKey);
    }

    assert.equal(PAYROLL_ATTACHMENTS.length, 13);
    assert.equal(viewerKeys.size, 13);
    assert.equal(calcKeys.size, 13);

    // Regresi spesifik kasus yang dilaporkan QA manual: Kasus 1 / PAY-0411
    const rinaOffer = PAYROLL_ATTACHMENTS.find(
      (item) =>
        item.caseId === "nov-2026-imn" && item.ticketCode === "PAY-0411"
    );
    assert.ok(rinaOffer);
    assert.notEqual(
      buildDocumentViewerKey(rinaOffer),
      buildCalcStepKey("nov-2026-imn", "PAY-0411")
    );
    assert.equal(
      buildDocumentViewerKey(null),
      "doc-viewer:closed"
    );
    assert.equal(viewerKeys.has(buildDocumentViewerKey(null)), false);
  });

  it("tetap menghasilkan key unik dan stabil bila satu tiket memiliki lebih dari satu lampiran", () => {
    const first = {
      caseId: "nov-2026-imn",
      ticketCode: "PAY-0411",
      filename: "Offering letter Rina Wulandari.pdf",
    };
    const second = {
      caseId: "nov-2026-imn",
      ticketCode: "PAY-0411",
      filename: "Lampiran kontrak PKWT Rina.pdf",
    };

    const key1a = buildDocumentViewerKey(first);
    const key1b = buildDocumentViewerKey(first);
    const key2 = buildDocumentViewerKey(second);
    const calcKey = buildCalcStepKey(first.caseId, first.ticketCode);

    // Stabil antar render
    assert.equal(key1a, key1b);
    // Unik antar dokumen pada tiket yang sama
    assert.notEqual(key1a, key2);
    // Tidak bertabrakan dengan CalcStepView
    assert.notEqual(key1a, calcKey);
    assert.notEqual(key2, calcKey);
  });
});
