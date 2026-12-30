import { randomUUID } from "node:crypto";
import {
  Account,
  Business,
  DailySummary,
  LedgerLine,
  Party,
  PartyType,
  PostingRequest,
  Transaction,
} from "./types";

export class LedgerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LedgerError";
  }
}

export class Ledger {
  private readonly businesses = new Map<string, Business>();
  private readonly parties = new Map<string, Party>();
  private readonly transactions = new Map<string, Transaction>();
  private readonly idempotency = new Map<string, { fingerprint: string; transactionId: string }>();
  private readonly reversedTransactionIds = new Set<string>();

  createBusiness(id: string, name: string): Business {
    requireText(id, "Business id");
    requireText(name, "Business name");
    if (this.businesses.has(id)) throw new LedgerError("Business id already exists");
    const business = { id, name };
    this.businesses.set(id, business);
    return { ...business };
  }

  createParty(id: string, businessId: string, name: string, type: PartyType): Party {
    this.requireBusiness(businessId);
    requireText(id, "Party id");
    requireText(name, "Party name");
    if (type !== "customer" && type !== "supplier") throw new LedgerError("Invalid party type");
    if (this.parties.has(id)) throw new LedgerError("Party id already exists");
    const party = { id, businessId, name, type };
    this.parties.set(id, party);
    return { ...party };
  }

  post(request: PostingRequest): Transaction {
    this.requireBusiness(request.businessId);
    requireText(request.idempotencyKey, "Idempotency key");
    const key = `${request.businessId}\u0000${request.idempotencyKey}`;
    const fingerprint = JSON.stringify(request);
    const prior = this.idempotency.get(key);
    if (prior) {
      if (prior.fingerprint !== fingerprint) {
        throw new LedgerError("Idempotency key was already used for a different posting");
      }
      return this.copyTransaction(this.requireTransaction(request.businessId, prior.transactionId));
    }

    const occurredAt = request.occurredAt ?? new Date();
    if (!(occurredAt instanceof Date) || Number.isNaN(occurredAt.getTime())) {
      throw new LedgerError("Occurred-at date is invalid");
    }
    const { partyId, lines } = this.buildLines(request);
    assertBalanced(lines);

    const transaction: Transaction = {
      id: randomUUID(),
      businessId: request.businessId,
      ...(partyId ? { partyId } : {}),
      type: request.type,
      occurredAt: occurredAt.toISOString(),
      idempotencyKey: request.idempotencyKey,
      lines,
    };
    this.transactions.set(transaction.id, transaction);
    this.idempotency.set(key, { fingerprint, transactionId: transaction.id });
    return this.copyTransaction(transaction);
  }

  reverseTransaction(businessId: string, transactionId: string): Transaction {
    this.requireBusiness(businessId);
    const original = this.requireTransaction(businessId, transactionId);
    if (original.type === "reversal") throw new LedgerError("A reversal cannot be reversed");
    if (this.reversedTransactionIds.has(transactionId)) {
      throw new LedgerError("Transaction has already been reversed");
    }
    const reversal: Transaction = {
      id: randomUUID(),
      businessId,
      ...(original.partyId ? { partyId: original.partyId } : {}),
      type: "reversal",
      occurredAt: new Date().toISOString(),
      idempotencyKey: `reversal:${transactionId}`,
      reversesTransactionId: transactionId,
      lines: original.lines.map((line) => ({
        ...line,
        side: line.side === "debit" ? "credit" : "debit",
      })),
    };
    assertBalanced(reversal.lines);
    this.transactions.set(reversal.id, reversal);
    this.reversedTransactionIds.add(transactionId);
    return this.copyTransaction(reversal);
  }

  getTransaction(businessId: string, transactionId: string): Transaction {
    this.requireBusiness(businessId);
    return this.copyTransaction(this.requireTransaction(businessId, transactionId));
  }

  getTransactions(businessId: string): Transaction[] {
    this.requireBusiness(businessId);
    return [...this.transactions.values()]
      .filter((transaction) => transaction.businessId === businessId)
      .map((transaction) => this.copyTransaction(transaction));
  }

  getPartyBalancePaise(businessId: string, partyId: string): number {
    const party = this.requireParty(businessId, partyId);
    let balance = 0;
    for (const transaction of this.transactions.values()) {
      if (transaction.businessId !== businessId) continue;
      for (const line of transaction.lines) {
        if (line.partyId !== party.id) continue;
        const isCustomerReceivable = party.type === "customer" && line.account === "receivable";
        const isSupplierPayable = party.type === "supplier" && line.account === "payable";
        if (!isCustomerReceivable && !isSupplierPayable) continue;
        const positiveSide = party.type === "customer" ? "debit" : "credit";
        balance += line.side === positiveSide ? line.amountPaise : -line.amountPaise;
      }
    }
    return balance;
  }

  getDailySummary(businessId: string, date: string): DailySummary {
    this.requireBusiness(businessId);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new LedgerError("Date must be YYYY-MM-DD");
    const summary: DailySummary = {
      date,
      salesPaise: 0,
      cashCollectedPaise: 0,
      upiCollectedPaise: 0,
      creditSalesPaise: 0,
      expensesPaise: 0,
      supplierPaymentsPaise: 0,
      outstandingDuesPaise: 0,
    };

    for (const transaction of this.transactions.values()) {
      if (transaction.businessId !== businessId || kolkataDate(transaction.occurredAt) !== date) continue;
      const sourceType = transaction.type === "reversal"
        ? this.requireTransaction(businessId, transaction.reversesTransactionId!).type
        : transaction.type;
      for (const line of transaction.lines) {
        if (line.account === "sales") {
          summary.salesPaise += signedBalance(line, "credit");
          if (sourceType === "sale" && line.account === "sales") {
            const receivable = transaction.lines.find((candidate) => candidate.account === "receivable");
            if (receivable) summary.creditSalesPaise += signedBalance(receivable, "debit");
          }
        }
        if (sourceType === "sale" || sourceType === "customer_payment") {
          if (line.account === "cash") summary.cashCollectedPaise += signedBalance(line, "debit");
          if (line.account === "upi") summary.upiCollectedPaise += signedBalance(line, "debit");
        }
        if (line.account === "expenses") summary.expensesPaise += signedBalance(line, "debit");
        if (sourceType === "supplier_payment" && line.account === "payable") {
          summary.supplierPaymentsPaise += signedBalance(line, "debit");
        }
      }
    }

    for (const party of this.parties.values()) {
      if (party.businessId !== businessId) continue;
      const balance = this.getPartyBalancePaise(businessId, party.id);
      summary.outstandingDuesPaise += Math.max(0, balance);
    }
    return summary;
  }

  private buildLines(request: PostingRequest): { partyId?: string; lines: LedgerLine[] } {
    switch (request.type) {
      case "sale": {
        requirePositivePaise(request.totalPaise, "Sale total");
        const paidPaise = request.paidPaise ?? 0;
        requireNonnegativePaise(paidPaise, "Paid amount");
        if (paidPaise > request.totalPaise) throw new LedgerError("Paid amount cannot exceed sale total");
        if (paidPaise > 0 && !request.paymentAccount) throw new LedgerError("Payment account is required");
        const duePaise = request.totalPaise - paidPaise;
        if (duePaise > 0 && !request.partyId) throw new LedgerError("A customer is required for a credit sale");
        if (request.partyId) this.requireParty(request.businessId, request.partyId, "customer");
        const lines: LedgerLine[] = [];
        if (paidPaise > 0) lines.push({ account: request.paymentAccount!, side: "debit", amountPaise: paidPaise });
        if (duePaise > 0) lines.push({ account: "receivable", side: "debit", amountPaise: duePaise, partyId: request.partyId });
        lines.push({ account: "sales", side: "credit", amountPaise: request.totalPaise });
        return { partyId: request.partyId, lines };
      }
      case "customer_payment": {
        requirePositivePaise(request.amountPaise, "Payment amount");
        this.requireParty(request.businessId, request.partyId, "customer");
        const due = this.getPartyBalancePaise(request.businessId, request.partyId);
        if (request.amountPaise > due && !request.isAdvance) {
          throw new LedgerError("Payment exceeds amount due; mark it as an advance to continue");
        }
        return {
          partyId: request.partyId,
          lines: [
            { account: request.paymentAccount, side: "debit", amountPaise: request.amountPaise },
            { account: "receivable", side: "credit", amountPaise: request.amountPaise, partyId: request.partyId },
          ],
        };
      }
      case "supplier_purchase": {
        requirePositivePaise(request.totalPaise, "Purchase total");
        this.requireParty(request.businessId, request.partyId, "supplier");
        const paidPaise = request.paidPaise ?? 0;
        requireNonnegativePaise(paidPaise, "Paid amount");
        if (paidPaise > request.totalPaise) throw new LedgerError("Paid amount cannot exceed purchase total");
        if (paidPaise > 0 && !request.paymentAccount) throw new LedgerError("Payment account is required");
        const duePaise = request.totalPaise - paidPaise;
        const lines: LedgerLine[] = [{ account: "purchases", side: "debit", amountPaise: request.totalPaise }];
        if (paidPaise > 0) lines.push({ account: request.paymentAccount!, side: "credit", amountPaise: paidPaise });
        if (duePaise > 0) lines.push({ account: "payable", side: "credit", amountPaise: duePaise, partyId: request.partyId });
        return { partyId: request.partyId, lines };
      }
      case "supplier_payment": {
        requirePositivePaise(request.amountPaise, "Payment amount");
        this.requireParty(request.businessId, request.partyId, "supplier");
        if (request.amountPaise > this.getPartyBalancePaise(request.businessId, request.partyId)) {
          throw new LedgerError("Payment exceeds amount due");
        }
        return {
          partyId: request.partyId,
          lines: [
            { account: "payable", side: "debit", amountPaise: request.amountPaise, partyId: request.partyId },
            { account: request.paymentAccount, side: "credit", amountPaise: request.amountPaise },
          ],
        };
      }
      case "expense":
        requirePositivePaise(request.amountPaise, "Expense amount");
        return {
          lines: [
            { account: "expenses", side: "debit", amountPaise: request.amountPaise },
            { account: request.paymentAccount, side: "credit", amountPaise: request.amountPaise },
          ],
        };
    }
  }

  private requireBusiness(businessId: string): Business {
    const business = this.businesses.get(businessId);
    if (!business) throw new LedgerError("Business not found");
    return business;
  }

  private requireParty(businessId: string, partyId: string, expectedType?: PartyType): Party {
    const party = this.parties.get(partyId);
    if (!party || party.businessId !== businessId) throw new LedgerError("Party not found in this business");
    if (expectedType && party.type !== expectedType) throw new LedgerError(`Party must be a ${expectedType}`);
    return party;
  }

  private requireTransaction(businessId: string, transactionId: string): Transaction {
    const transaction = this.transactions.get(transactionId);
    if (!transaction || transaction.businessId !== businessId) {
      throw new LedgerError("Transaction not found in this business");
    }
    return transaction;
  }

  private copyTransaction(transaction: Transaction): Transaction {
    return { ...transaction, lines: transaction.lines.map((line) => ({ ...line })) };
  }
}

export function assertBalanced(lines: LedgerLine[]): void {
  const debits = lines.filter((line) => line.side === "debit").reduce((sum, line) => sum + line.amountPaise, 0);
  const credits = lines.filter((line) => line.side === "credit").reduce((sum, line) => sum + line.amountPaise, 0);
  if (debits !== credits) throw new LedgerError("Transaction debits must equal credits");
}

function signedBalance(line: LedgerLine, positiveSide: "debit" | "credit"): number {
  return line.side === positiveSide ? line.amountPaise : -line.amountPaise;
}

function requireText(value: string, label: string): void {
  if (!value || !value.trim()) throw new LedgerError(`${label} is required`);
}

function requirePositivePaise(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value <= 0) throw new LedgerError(`${label} must be a positive whole number of paise`);
}

function requireNonnegativePaise(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) throw new LedgerError(`${label} must be a nonnegative whole number of paise`);
}

function kolkataDate(isoDate: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(isoDate));
  const value = (type: string) => parts.find((part) => part.type === type)!.value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}
