export type Account =
  | "cash"
  | "upi"
  | "receivable"
  | "payable"
  | "sales"
  | "purchases"
  | "expenses";

export type PartyType = "customer" | "supplier";
export type PaymentAccount = "cash" | "upi";
export type TransactionType =
  | "sale"
  | "customer_payment"
  | "supplier_purchase"
  | "supplier_payment"
  | "expense"
  | "reversal";

export interface Business {
  id: string;
  name: string;
}

export interface Party {
  id: string;
  businessId: string;
  name: string;
  type: PartyType;
}

export interface LedgerLine {
  account: Account;
  side: "debit" | "credit";
  amountPaise: number;
  partyId?: string;
}

export interface Transaction {
  id: string;
  businessId: string;
  partyId?: string;
  type: TransactionType;
  occurredAt: string;
  idempotencyKey: string;
  lines: LedgerLine[];
  reversesTransactionId?: string;
  reversedByTransactionId?: string;
}

interface PostingBase {
  businessId: string;
  idempotencyKey: string;
  occurredAt?: Date;
}

export interface SalePosting extends PostingBase {
  type: "sale";
  partyId?: string;
  totalPaise: number;
  paidPaise?: number;
  paymentAccount?: PaymentAccount;
}

export interface CustomerPaymentPosting extends PostingBase {
  type: "customer_payment";
  partyId: string;
  amountPaise: number;
  paymentAccount: PaymentAccount;
  isAdvance?: boolean;
}

export interface SupplierPurchasePosting extends PostingBase {
  type: "supplier_purchase";
  partyId: string;
  totalPaise: number;
  paidPaise?: number;
  paymentAccount?: PaymentAccount;
}

export interface SupplierPaymentPosting extends PostingBase {
  type: "supplier_payment";
  partyId: string;
  amountPaise: number;
  paymentAccount: PaymentAccount;
}

export interface ExpensePosting extends PostingBase {
  type: "expense";
  amountPaise: number;
  paymentAccount: PaymentAccount;
}

export type PostingRequest =
  | SalePosting
  | CustomerPaymentPosting
  | SupplierPurchasePosting
  | SupplierPaymentPosting
  | ExpensePosting;

export interface DailySummary {
  date: string;
  salesPaise: number;
  cashCollectedPaise: number;
  upiCollectedPaise: number;
  creditSalesPaise: number;
  expensesPaise: number;
  supplierPaymentsPaise: number;
  outstandingDuesPaise: number;
}
