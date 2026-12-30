import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Ledger, LedgerError, assertBalanced } from "./ledger";
import { PostingRequest } from "./types";

const DAY = new Date("2026-12-30T08:00:00.000Z");

function setup() {
  const ledger = new Ledger();
  ledger.createBusiness("shop-a", "Shop A");
  ledger.createBusiness("shop-b", "Shop B");
  ledger.createParty("ramesh", "shop-a", "Ramesh", "customer");
  ledger.createParty("supplier", "shop-a", "Supplier", "supplier");
  ledger.createParty("other-customer", "shop-b", "Other Customer", "customer");
  return ledger;
}

function sale(key = "sale-1", paidPaise = 40_000) : PostingRequest {
  return {
    type: "sale",
    businessId: "shop-a",
    idempotencyKey: key,
    occurredAt: DAY,
    partyId: "ramesh",
    totalPaise: 120_000,
    paidPaise,
    paymentAccount: "cash",
  };
}

describe("ledger core", () => {
  it("posts a ₹1,200 sale with ₹400 cash and leaves ₹800 due", () => {
    const ledger = setup();
    const transaction = ledger.post(sale());
    assert.equal(ledger.getPartyBalancePaise("shop-a", "ramesh"), 80_000);
    assert.deepEqual(transaction.lines, [
      { account: "cash", side: "debit", amountPaise: 40_000 },
      { account: "receivable", side: "debit", amountPaise: 80_000, partyId: "ramesh" },
      { account: "sales", side: "credit", amountPaise: 120_000 },
    ]);
  });

  it("posts a ₹500 customer payment and reversal restores the ₹800 due", () => {
    const ledger = setup();
    ledger.post(sale());
    const payment = ledger.post({
      type: "customer_payment", businessId: "shop-a", idempotencyKey: "payment-1",
      occurredAt: DAY, partyId: "ramesh", amountPaise: 50_000, paymentAccount: "upi",
    });
    assert.equal(ledger.getPartyBalancePaise("shop-a", "ramesh"), 30_000);
    const reversal = ledger.reverseTransaction("shop-a", payment.id);
    assert.equal(reversal.reversesTransactionId, payment.id);
    assert.equal(ledger.getPartyBalancePaise("shop-a", "ramesh"), 80_000);
  });

  it("returns the original transaction for an idempotent retry", () => {
    const ledger = setup();
    const first = ledger.post(sale());
    const retry = ledger.post(sale());
    assert.equal(retry.id, first.id);
    assert.equal(ledger.getTransactions("shop-a").length, 1);
    assert.throws(() => ledger.post(sale("sale-1", 30_000)), LedgerError);
  });

  it("rejects a second reversal", () => {
    const ledger = setup();
    const transaction = ledger.post(sale());
    ledger.reverseTransaction("shop-a", transaction.id);
    assert.throws(() => ledger.reverseTransaction("shop-a", transaction.id), /already been reversed/);
  });

  it("rejects zero, negative and fractional-paise amounts", () => {
    const ledger = setup();
    for (const value of [0, -1, 1.5]) {
      assert.throws(() => ledger.post({
        type: "expense", businessId: "shop-a", idempotencyKey: `expense-${value}`,
        amountPaise: value, paymentAccount: "cash",
      }), LedgerError);
    }
  });

  it("rejects customer overpayment unless marked as an advance", () => {
    const ledger = setup();
    ledger.post(sale());
    const payment = {
      type: "customer_payment" as const, businessId: "shop-a", idempotencyKey: "overpay",
      partyId: "ramesh", amountPaise: 90_000, paymentAccount: "cash" as const,
    };
    assert.throws(() => ledger.post(payment), /mark it as an advance/);
    ledger.post({ ...payment, isAdvance: true });
    assert.equal(ledger.getPartyBalancePaise("shop-a", "ramesh"), -10_000);
  });

  it("keeps records scoped to their business", () => {
    const ledger = setup();
    const transaction = ledger.post(sale());
    assert.throws(() => ledger.getTransaction("shop-b", transaction.id), /not found in this business/);
    assert.throws(() => ledger.reverseTransaction("shop-b", transaction.id), /not found in this business/);
    assert.throws(() => ledger.post({
      type: "customer_payment", businessId: "shop-b", idempotencyKey: "wrong-party",
      partyId: "ramesh", amountPaise: 1, paymentAccount: "cash",
    }), /not found in this business/);
    assert.equal(ledger.getTransactions("shop-b").length, 0);
  });

  it("keeps debits equal to credits for every posting type", () => {
    const ledger = setup();
    const requests: PostingRequest[] = [
      sale("type-sale", 120_000),
      { type: "sale", businessId: "shop-a", idempotencyKey: "type-credit-sale", partyId: "ramesh", totalPaise: 5_000 },
      { type: "customer_payment", businessId: "shop-a", idempotencyKey: "type-customer-payment", partyId: "ramesh", amountPaise: 1_000, paymentAccount: "cash" },
      { type: "supplier_purchase", businessId: "shop-a", idempotencyKey: "type-purchase", partyId: "supplier", totalPaise: 10_000, paidPaise: 2_000, paymentAccount: "upi" },
      { type: "supplier_payment", businessId: "shop-a", idempotencyKey: "type-supplier-payment", partyId: "supplier", amountPaise: 1_000, paymentAccount: "cash" },
      { type: "expense", businessId: "shop-a", idempotencyKey: "type-expense", amountPaise: 800, paymentAccount: "upi" },
    ];
    for (const request of requests) assertBalanced(ledger.post(request).lines);
  });

  it("tracks supplier dues and reports supplier payments and expenses", () => {
    const ledger = setup();
    ledger.post({
      type: "supplier_purchase", businessId: "shop-a", idempotencyKey: "supplier-purchase-balance",
      occurredAt: DAY, partyId: "supplier", totalPaise: 10_000, paidPaise: 2_000, paymentAccount: "cash",
    });
    ledger.post({
      type: "supplier_payment", businessId: "shop-a", idempotencyKey: "supplier-payment-balance",
      occurredAt: DAY, partyId: "supplier", amountPaise: 3_000, paymentAccount: "upi",
    });
    ledger.post({
      type: "expense", businessId: "shop-a", idempotencyKey: "summary-expense",
      occurredAt: DAY, amountPaise: 4_000, paymentAccount: "cash",
    });
    assert.equal(ledger.getPartyBalancePaise("shop-a", "supplier"), 5_000);
    const summary = ledger.getDailySummary("shop-a", "2026-12-30");
    assert.equal(summary.supplierPaymentsPaise, 3_000);
    assert.equal(summary.expensesPaise, 4_000);
    assert.equal(summary.outstandingDuesPaise, 5_000);
  });

  it("groups entries by Asia/Kolkata date and removes reversed daily totals", () => {
    const ledger = setup();
    const saleTxn = ledger.post({ ...sale("summary-sale", 40_000), occurredAt: new Date("2026-12-29T19:00:00.000Z") });
    ledger.post({
      type: "customer_payment", businessId: "shop-a", idempotencyKey: "summary-payment",
      occurredAt: new Date("2026-12-30T00:00:00.000Z"), partyId: "ramesh", amountPaise: 10_000, paymentAccount: "upi",
    });
    const summary = ledger.getDailySummary("shop-a", "2026-12-30");
    assert.equal(summary.salesPaise, 120_000);
    assert.equal(summary.cashCollectedPaise, 40_000);
    assert.equal(summary.upiCollectedPaise, 10_000);
    assert.equal(summary.creditSalesPaise, 80_000);
    ledger.reverseTransaction("shop-a", saleTxn.id);
    const afterReversal = ledger.getDailySummary("shop-a", "2026-12-30");
    assert.equal(afterReversal.salesPaise, 0);
    assert.equal(afterReversal.cashCollectedPaise, 0);
    assert.equal(afterReversal.creditSalesPaise, 0);
  });
});
