import { isAxiosError } from "axios";
import { getApiErrorMessage } from "@/api/errorHandler";
import { useLanguage } from "@/i18n/useLanguage";
import type { Language } from "@/i18n/config";

const en = {
  weeklyFinancePeriod: "Financial record period",
  weeklyFinancePeriodHint:
    "Weeks run Monday to Sunday in Taunggyi. Choose a week or a custom date range.",
  weeklyFinanceCurrent: "This week",
  weeklyFinancePrevious: "Last week",
  weeklyFinanceApply: "Apply date range",
  weeklyFinanceDraft: "Date changes are not applied yet.",
  weeklyFinanceTools: "Additional financial tools",
  weeklyFinancePending:
    "Pending records from all dates are shown here, separately from confirmed totals for the selected period.",
  frTitle: "Financial Reports",
  frDescription:
    "Generate daily and monthly financial reports using the selected reporting period.",
  frDailyDonations: "Daily donation report",
  frDailyFunds: "Daily fund report",
  frMonthlyDonations: "Monthly donation report",
  frMonthlyIncome: "Monthly income report",
  frType: "Report type",
  frDate: "Report date",
  frMonth: "Report month",
  frGenerate: "Generate report",
  frInvalid: "Select a valid reporting period.",
  frBasis:
    "Adjustments are attributed to the original transaction date. Results reflect current authorisation decisions, not historical as-of balances.",
  frDraft:
    "Changes are not applied. Generate a report to update the displayed period.",
  frError: "Unable to load the financial report.",
  frLoading: "Loading financial report",
  frEmpty: "No records for this reporting period.",
  frIncomeNote:
    "Confirmed income only, including authorised adjustments. Fund expenses are excluded; this is not a net balance.",
  frDailyNote:
    "The confirmed total includes authorised adjustments. This report does not provide a separate adjustment subtotal.",
  frAdjustments: "Authorised adjustment total",
  frConfirmed: "Confirmed total",
  frTotalIncome: "Total confirmed income",
  frDonationDetails: "View donation records",
  financeManagement: "Finance Management",
  financeDescription:
    "Monitor church donations, fund transactions, and financial authorisations.",
  manageDonations: "Manage Donations",
  adjustmentManagement: "Financial Corrections and Reversals",
  adjustmentDescription:
    "Create or review adjustments linked to an authorised donation or fund transaction.",
  adjustmentOriginalRule:
    "Original records remain unchanged. Adjustments use the original currency and require a separate authorisation decision.",
  adjustmentSelectSource: "Authorised original record",
  adjustmentChooseSource: "Select an original record",
  adjustmentNoSource: "No authorised original records found.",
  adjustmentCreate: "Create adjustment",
  adjustmentEdit: "Edit pending adjustment",
  adjustmentPendingRule:
    "New adjustments are pending. Only pending adjustments can be edited.",
  adjustmentAmountHint:
    "Enter a nonzero signed amount with at most 12 whole digits and 2 decimal places.",
  adjustmentAmountInvalid: "Enter a valid nonzero decimal amount.",
  adjustmentReversalHint:
    "A reversal must oppose the remaining amount and cannot exceed it. The server checks authorised adjustments and pending reversals. Review linked records before submitting.",
  adjustmentConfirm:
    "I have reviewed the original record, currency, linked adjustments and signed amount.",
  adjustmentSave: "Save pending adjustment",
  adjustmentSaved:
    "Pending adjustment saved. Review it in Financial Authorisation.",
  adjustmentSaveError:
    "Unable to save the adjustment. Refresh and review linked records before trying again.",
  historyManagement: "Financial Transaction History",
  historyDescription:
    "Review source transactions, linked adjustments, authorisation decisions and audit events.",
  historyRecords: "Financial records",
  historyRefresh: "Refresh history",
  historyError: "Unable to load financial history.",
  historyLoading: "Loading financial history",
  historyEmpty: "No matching financial records.",
  historyView: "View record",
  historyDetails: "Transaction details",
  historyCreatedBy: "Created by (staff ID)",
  historyCreatedAt: "Created at",
  historyUpdatedBy: "Last updated by (staff ID)",
  historyUpdatedAt: "Last updated at",
  historyAuthorisedBy: "Authorised by (staff ID)",
  historyAuthorisedAt: "Authorised at",
  historyCurrencyUnavailable: "Currency not verified",
  historyOriginal: "Linked original record",
  historyOpenOriginal: "View original record",
  historyLinked: "Linked corrections and reversals",
  historyNoLinked: "No linked adjustments recorded.",
  historyAdjustmentDates:
    "Adjustment date filters use the creation date in UTC. Category filtering is available for source transactions only.",
  historySeeDetails: "View details for amount and currency",
  manageAuthorisations: "Manage Authorisations",
  authManagement: "Financial Authorisation",
  authDescription:
    "Review pending financial records before authorising or rejecting them.",
  authReview: "Review record",
  authReviewDescription:
    "Check the record details and confirm your decision. Decisions cannot be undone here.",
  authRecordId: "Record ID",
  authRecordType: "Record type",
  authLoadingDetail: "Loading record details",
  authDetailError: "Unable to load the record details.",
  authUnavailable:
    "This record is no longer pending or its linked record cannot be verified. Refresh or close the review.",
  authOriginalAmount: "Original amount",
  authOriginalId: "Original record ID",
  authAdjustmentType: "Adjustment type",
  authCorrection: "Correction",
  authReversal: "Reversal",
  authDelta: "Adjustment amount",
  authAdjustmentReason: "Adjustment reason",
  authDecision: "Decision",
  authChoose: "Select a decision",
  authApprove: "Authorise",
  authReject: "Reject",
  authReason: "Decision reason",
  authReasonHint:
    "A reason is required for rejection and optional for authorisation.",
  authConfirm: "I have reviewed this record and confirm the selected decision.",
  authSubmit: "Submit decision",
  authSaveError:
    "Unable to submit the decision. Refresh the record before trying again.",
  authRefresh: "Refresh records",
  authSaved: "Financial decision recorded.",
  authEmpty: "No pending financial records found.",
  authAdjustments: "Financial adjustments",
  authAmountOnReview: "See review details",
  manageFunds: "Manage Daily Funds",
  fundManagement: "Daily Fund Management",
  fundDescription: "Record and review church fund income and expenses.",
  recordFund: "Record fund transaction",
  editFund: "Edit pending fund transaction",
  fundPendingRule:
    "New records require authorisation. Only pending records can be edited.",
  fundTransactionType: "Transaction type",
  fundTypeIncome: "Income",
  fundTypeExpense: "Expense",
  fundAllTypes: "All transaction types",
  fundCategory: "Fund category",
  fundAmountHint: "Enter a positive amount with up to two decimal places.",
  fundAmountInvalid:
    "Enter a positive amount of at most 12 whole digits and two decimal places.",
  saveFund: "Save fund transaction",
  fundSaved: "Fund transaction saved.",
  fundSaveError: "Unable to save the fund transaction.",
  fundRecords: "Fund transactions",
  fundRecordCount: "{count} fund transactions found",
  fundLoadingCategories: "Loading fund categories",
  fundCategoriesError: "Unable to load fund categories.",
  fundLoading: "Loading fund transactions",
  fundLoadError: "Unable to load fund transactions.",
  fundEmpty: "No fund transactions found.",
  financialOverview: "Financial Overview",
  confirmedSummary: "Confirmed Financial Summary",
  summaryDescription:
    "Authorised financial totals, displayed separately by currency.",
  loadingSummary: "Loading financial summary",
  loadSummaryError: "Unable to load the financial summary. Please try again.",
  retry: "Retry",
  reportingPeriod: "Reporting period: {start} — {end}",
  allDates: "All available dates",
  untilPresent: "Present",
  donations: "Donations",
  donationIncome: "Authorised donation income",
  fundIncome: "Fund Income",
  fundIncomeDescription: "Authorised fund income",
  fundExpenses: "Fund Expenses",
  fundExpensesDescription: "Authorised fund expenses",
  noSummary: "No financial summary is currently available.",
  pendingAuthorisations: "Pending Authorisations",
  pendingDescription: "Financial records awaiting an authorisation decision.",
  pendingOne: "{count} pending record",
  pendingMany: "{count} pending records",
  loadingPending: "Loading pending authorisations",
  loadPendingError: "Unable to load pending authorisations. Please try again.",
  pendingDonations: "Pending Donations",
  pendingFunds: "Pending Fund Transactions",
  pendingAdjustments: "Pending Adjustments",
  noPending: "No pending authorisation information is currently available.",
  financialControl: "Financial Control",
  controlDescription:
    "Overview of the financial management principles applied by this system.",
  confirmedRule:
    "Only authorised financial records contribute to confirmed financial totals.",
  currencyRule:
    "Different currencies are displayed independently and are never combined without an approved conversion process.",
  pendingRule:
    "Pending records remain separate until an authorisation decision is made.",
  adjustmentRule:
    "Authorised financial records must be corrected through financial adjustments rather than direct modification.",
  authorised: "Authorised",
  pending: "Pending",
  rejected: "Rejected",
  clear: "Clear",
  noTotals: "No authorised totals available.",
  donationManagement: "Donation Management",
  donationDescription: "Record, review and manage church donations.",
  recordDonation: "Record donation",
  recordHeading: "Record a donation",
  editHeading: "Edit pending donation",
  recordDescription:
    "Enter the donation details below. New donations require authorisation.",
  onlyPending: "Only pending donations can be edited.",
  cancel: "Cancel",
  transactionDate: "Transaction date",
  donationAmount: "Donation amount",
  currencyCode: "Currency code",
  currencyHint: "Use a three-letter currency code.",
  donationCategory: "Donation category",
  selectCategory: "Select a category",
  loadCategoriesError: "Unable to load donation categories.",
  paymentMethod: "Payment method",
  paymentPlaceholder: "Cash, bank transfer, etc.",
  anonymousDonation: "Anonymous donation",
  donorIdentity: "Donor identity",
  donorPlaceholder: "Donor name or identification",
  donorHint:
    "Optional. This information is not displayed in the donation table.",
  notes: "Notes",
  notesPlaceholder: "Additional information (optional)",
  saveError: "Unable to save the donation.",
  saveDonation: "Save donation",
  saveChanges: "Save changes",
  records: "Donation records",
  recordCount: "{count} donation records found",
  recordsDescription: "Review and manage recorded donations.",
  status: "Status",
  allStatuses: "All statuses",
  category: "Category",
  allCategories: "All categories",
  fromDate: "From date",
  toDate: "To date",
  clearFilters: "Clear filters",
  loadingDonations: "Loading donations",
  loadDonationsError: "Unable to load donation records.",
  tryAgain: "Try again",
  noDonations: "No donations found",
  noDonationsDescription: "Record a donation or adjust your filters.",
  date: "Date",
  amount: "Amount",
  donor: "Donor",
  action: "Action",
  unknownCategory: "Unknown category",
  anonymous: "Anonymous",
  notDisplayed: "Not displayed",
  edit: "Edit",
  locked: "Locked",
  networkError:
    "Unable to connect to the server. Please check your connection.",
  authRequired: "Please sign in again.",
  accessDenied: "You do not have permission to access financial data.",
  conflict: "The finance operation conflicts with existing data.",
  financeError: "A finance operation failed.",
  validUser: "A valid user is required.",
  inactiveUser: "An inactive user cannot manage donations.",
  managerOnly: "Only an active Pastor or Administrator can manage donations.",
  validDonation: "A valid donation ID is required.",
  donorText: "Donor identity must be text.",
  validCategory: "A valid financial category is required.",
  fieldSupplied: "At least one donation field must be supplied.",
  fieldProvided: "At least one donation field must be provided.",
  notFound: "Donation does not exist.",
  paymentRequired: "Payment method is required.",
  requiredField: "This field is required.",
  invalidNumber: "A valid number is required.",
  invalidDate:
    "Date has wrong format. Use one of these formats instead: YYYY-MM-DD.",
};
const my: Record<keyof typeof en, string> = {
  weeklyFinancePeriod: "ဘဏ္ဍာရေး မှတ်တမ်း ကာလ",
  weeklyFinancePeriodHint:
    "တောင်ကြီးဒေသအချိန်အရ တနင်္လာနေ့မှ တနင်္ဂနွေနေ့အထိ ဖြစ်သည်။ အပတ် သို့မဟုတ် ရက်စွဲကာလ ရွေးချယ်ပါ။",
  weeklyFinanceCurrent: "ယခုအပတ်",
  weeklyFinancePrevious: "ပြီးခဲ့သောအပတ်",
  weeklyFinanceApply: "ရက်စွဲကာလ အသုံးပြုရန်",
  weeklyFinanceDraft: "ပြောင်းလဲထားသော ရက်စွဲများကို အသုံးမပြုရသေးပါ။",
  weeklyFinanceTools: "အခြား ဘဏ္ဍာရေး လုပ်ဆောင်ချက်များ",
  weeklyFinancePending:
    "ရက်စွဲအားလုံး၏ ဆိုင်းငံ့မှတ်တမ်းများကို ရွေးချယ်ထားသော ကာလ၏ အတည်ပြု စုစုပေါင်းငွေများနှင့် သီးခြား ဖော်ပြထားသည်။",
  frTitle: "ဘဏ္ဍာရေး အစီရင်ခံစာများ",
  frDescription: "ရွေးချယ်ထားသော ကာလအလိုက် နေ့စဉ်နှင့် လစဉ် ဘဏ္ဍာရေး အစီရင်ခံစာများ ထုတ်ယူပါ။",
  frDailyDonations: "နေ့စဉ် အလှူငွေ အစီရင်ခံစာ",
  frDailyFunds: "နေ့စဉ် ရန်ပုံငွေ အစီရင်ခံစာ",
  frMonthlyDonations: "လစဉ် အလှူငွေ အစီရင်ခံစာ",
  frMonthlyIncome: "လစဉ် ဝင်ငွေ အစီရင်ခံစာ",
  frType: "အစီရင်ခံစာ အမျိုးအစား",
  frDate: "အစီရင်ခံစာ ရက်စွဲ",
  frMonth: "အစီရင်ခံစာ လ",
  frGenerate: "အစီရင်ခံစာ ထုတ်ယူရန်",
  frInvalid: "မှန်ကန်သော အစီရင်ခံစာ ကာလ ရွေးချယ်ပါ။",
  frBasis:
    "ပြင်ဆင်ချက်များကို မူလငွေစာရင်း ရက်စွဲအလိုက် တွက်ချက်သည်။ ရလဒ်များသည် လက်ရှိ အတည်ပြုဆုံးဖြတ်ချက်များကို ဖော်ပြပြီး ယခင်ရက်စွဲရှိ လက်ကျန်ငွေများ မဟုတ်ပါ။",
  frDraft: "ရွေးချယ်မှုအသစ်ကို မအသုံးပြုရသေးပါ။ ဖော်ပြထားသော ကာလကို ပြောင်းရန် အစီရင်ခံစာ ထုတ်ယူပါ။",
  frError: "ဘဏ္ဍာရေး အစီရင်ခံစာ ရယူ၍မရပါ။",
  frLoading: "ဘဏ္ဍာရေး အစီရင်ခံစာ ရယူနေသည်",
  frEmpty: "ဤအစီရင်ခံစာ ကာလအတွက် မှတ်တမ်း မရှိပါ။",
  frIncomeNote:
    "အတည်ပြုပြီး ပြင်ဆင်ချက်များ အပါအဝင် အတည်ပြုပြီး ဝင်ငွေများသာ ဖြစ်သည်။ ရန်ပုံငွေ ထွက်ငွေများ မပါဝင်သဖြင့် အသားတင် လက်ကျန်ငွေ မဟုတ်ပါ။",
  frDailyNote:
    "အတည်ပြု စုစုပေါင်းငွေတွင် အတည်ပြုပြီး ပြင်ဆင်ချက်များ ပါဝင်သည်။ ဤအစီရင်ခံစာတွင် ပြင်ဆင်ချက် စုစုပေါင်းကို သီးခြား မဖော်ပြပါ။",
  frAdjustments: "အတည်ပြုပြီး ပြင်ဆင်ချက် စုစုပေါင်း",
  frConfirmed: "အတည်ပြု စုစုပေါင်း",
  frTotalIncome: "အတည်ပြုပြီး ဝင်ငွေ စုစုပေါင်း",
  frDonationDetails: "အလှူငွေ မှတ်တမ်းများ ကြည့်ရန်",
  financeManagement: "ဘဏ္ဍာရေး စီမံခန့်ခွဲခြင်း",
  financeDescription:
    "အသင်းတော်၏ အလှူငွေများ၊ ရန်ပုံငွေ အဝင်အထွက်များနှင့် ဘဏ္ဍာရေး အတည်ပြုမှုများကို စောင့်ကြည့်ပါ။",
  manageDonations: "အလှူငွေများ စီမံရန်",
  adjustmentManagement: "ဘဏ္ဍာရေး ပြင်ဆင်ချက်နှင့် ပြန်လည်ပယ်ဖျက်ချက်များ",
  adjustmentDescription:
    "အတည်ပြုပြီး အလှူငွေ သို့မဟုတ် ရန်ပုံငွေ မှတ်တမ်းနှင့် ချိတ်ဆက်ထားသော ပြင်ဆင်ချက်များကို ဖန်တီး၍ စစ်ဆေးပါ။",
  adjustmentOriginalRule:
    "မူလမှတ်တမ်းများကို မပြောင်းလဲပါ။ ပြင်ဆင်ချက်များသည် မူလငွေကြေးကို အသုံးပြုပြီး သီးခြားအတည်ပြုဆုံးဖြတ်ချက် လိုအပ်သည်။",
  adjustmentSelectSource: "အတည်ပြုပြီး မူလမှတ်တမ်း",
  adjustmentChooseSource: "မူလမှတ်တမ်း ရွေးချယ်ပါ",
  adjustmentNoSource: "အတည်ပြုပြီး မူလမှတ်တမ်း မတွေ့ရှိပါ။",
  adjustmentCreate: "ပြင်ဆင်ချက် ဖန်တီးရန်",
  adjustmentEdit: "ဆိုင်းငံ့ထားသော ပြင်ဆင်ချက် ပြင်ဆင်ရန်",
  adjustmentPendingRule:
    "ပြင်ဆင်ချက်အသစ်များသည် ဆိုင်းငံ့အခြေအနေ ဖြစ်သည်။ ဆိုင်းငံ့ထားသော ပြင်ဆင်ချက်များကိုသာ ပြင်ဆင်နိုင်သည်။",
  adjustmentAmountHint:
    "သုညမဟုတ်သော အပေါင်း သို့မဟုတ် အနုတ် ငွေပမာဏကို ကိန်းပြည့် ၁၂ လုံးနှင့် ဒဿမ ၂ နေရာအထိ ထည့်ပါ။",
  adjustmentAmountInvalid: "သုညမဟုတ်သော မှန်ကန်သည့် ဒဿမငွေပမာဏ ထည့်ပါ။",
  adjustmentReversalHint:
    "ပြန်လည်ပယ်ဖျက်ငွေပမာဏသည် ကျန်ရှိငွေပမာဏနှင့် ဆန့်ကျင်ဘက်ဖြစ်ရမည်၊ ထိုပမာဏထက် မကျော်ရပါ။ ဆာဗာက အတည်ပြုပြီး ပြင်ဆင်ချက်များနှင့် ဆိုင်းငံ့ထားသော ပြန်လည်ပယ်ဖျက်ချက်များကို စစ်ဆေးသည်။ မတင်သွင်းမီ ချိတ်ဆက်မှတ်တမ်းများကို စစ်ဆေးပါ။",
  adjustmentConfirm:
    "မူလမှတ်တမ်း၊ ငွေကြေး၊ ချိတ်ဆက်ပြင်ဆင်ချက်များနှင့် အပေါင်းအနုတ် ငွေပမာဏကို စစ်ဆေးပြီးပါပြီ။",
  adjustmentSave: "ဆိုင်းငံ့ ပြင်ဆင်ချက် သိမ်းဆည်းရန်",
  adjustmentSaved: "ဆိုင်းငံ့ ပြင်ဆင်ချက် သိမ်းဆည်းပြီးပါပြီ။ ဘဏ္ဍာရေး အတည်ပြုခြင်းတွင် စစ်ဆေးပါ။",
  adjustmentSaveError:
    "ပြင်ဆင်ချက် သိမ်းဆည်း၍မရပါ။ ထပ်မံမကြိုးစားမီ ချိတ်ဆက်မှတ်တမ်းများ ပြန်လည်ရယူ၍ စစ်ဆေးပါ။",
  historyManagement: "ဘဏ္ဍာရေး ငွေစာရင်း မှတ်တမ်း",
  historyDescription:
    "မူလငွေစာရင်းများ၊ ချိတ်ဆက်ထားသော ပြင်ဆင်ချက်များ၊ အတည်ပြုဆုံးဖြတ်ချက်များနှင့် စစ်ဆေးမှု မှတ်တမ်းများကို ကြည့်ရှုပါ။",
  historyRecords: "ဘဏ္ဍာရေး မှတ်တမ်းများ",
  historyRefresh: "မှတ်တမ်း ပြန်လည်ရယူရန်",
  historyError: "ဘဏ္ဍာရေး မှတ်တမ်း ရယူ၍မရပါ။",
  historyLoading: "ဘဏ္ဍာရေး မှတ်တမ်း ရယူနေသည်",
  historyEmpty: "ကိုက်ညီသော ဘဏ္ဍာရေး မှတ်တမ်း မရှိပါ။",
  historyView: "မှတ်တမ်း ကြည့်ရန်",
  historyDetails: "ငွေစာရင်း အသေးစိတ်",
  historyCreatedBy: "မှတ်တမ်းတင်သူ (ဝန်ထမ်း ID)",
  historyCreatedAt: "မှတ်တမ်းတင်ချိန်",
  historyUpdatedBy: "နောက်ဆုံး ပြင်ဆင်သူ (ဝန်ထမ်း ID)",
  historyUpdatedAt: "နောက်ဆုံး ပြင်ဆင်ချိန်",
  historyAuthorisedBy: "အတည်ပြုသူ (ဝန်ထမ်း ID)",
  historyAuthorisedAt: "အတည်ပြုချိန်",
  historyCurrencyUnavailable: "ငွေကြေးအမျိုးအစားကို အတည်မပြုနိုင်ပါ",
  historyOriginal: "ချိတ်ဆက်ထားသော မူလမှတ်တမ်း",
  historyOpenOriginal: "မူလမှတ်တမ်း ကြည့်ရန်",
  historyLinked: "ချိတ်ဆက်ထားသော ပြင်ဆင်ချက်နှင့် ပြန်လည်ပယ်ဖျက်ချက်များ",
  historyNoLinked: "ချိတ်ဆက်ထားသော ပြင်ဆင်ချက် မရှိပါ။",
  historyAdjustmentDates:
    "ပြင်ဆင်ချက်များ၏ ရက်စွဲစစ်ထုတ်မှုတွင် UTC မှတ်တမ်းတင်ရက်ကို အသုံးပြုသည်။ အမျိုးအစား စစ်ထုတ်မှုကို မူလငွေစာရင်းများအတွက်သာ အသုံးပြုနိုင်သည်။",
  historySeeDetails: "ငွေပမာဏနှင့် ငွေကြေးအမျိုးအစားအတွက် အသေးစိတ် ကြည့်ပါ",
  manageAuthorisations: "ဘဏ္ဍာရေး အတည်ပြုမှုများ စီမံရန်",
  authManagement: "ဘဏ္ဍာရေး အတည်ပြုခြင်း",
  authDescription:
    "ဆိုင်းငံ့ထားသော ဘဏ္ဍာရေး မှတ်တမ်းများကို အတည်ပြုခြင်း သို့မဟုတ် ပယ်ချခြင်း မပြုမီ စစ်ဆေးပါ။",
  authReview: "မှတ်တမ်း စစ်ဆေးရန်",
  authReviewDescription:
    "မှတ်တမ်း အသေးစိတ်ကို စစ်ဆေး၍ ဆုံးဖြတ်ချက်ကို အတည်ပြုပါ။ ဤနေရာတွင် ဆုံးဖြတ်ချက်ကို ပြန်ဖျက်၍မရပါ။",
  authRecordId: "မှတ်တမ်း ID",
  authRecordType: "မှတ်တမ်း အမျိုးအစား",
  authLoadingDetail: "မှတ်တမ်း အသေးစိတ် ရယူနေသည်",
  authDetailError: "မှတ်တမ်း အသေးစိတ် ရယူ၍မရပါ။",
  authUnavailable:
    "ဤမှတ်တမ်းသည် ဆိုင်းငံ့အခြေအနေ မဟုတ်တော့ပါ သို့မဟုတ် ချိတ်ဆက်ထားသော မှတ်တမ်းကို စစ်ဆေး၍မရပါ။ ပြန်လည်ရယူပါ သို့မဟုတ် စစ်ဆေးမှုကို ပိတ်ပါ။",
  authOriginalAmount: "မူလ ငွေပမာဏ",
  authOriginalId: "မူလ မှတ်တမ်း ID",
  authAdjustmentType: "ပြင်ဆင်ချက် အမျိုးအစား",
  authCorrection: "ပြင်ဆင်ချက်",
  authReversal: "ငွေစာရင်း ပြန်လှန်ချက်",
  authDelta: "ပြင်ဆင်သည့် ငွေပမာဏ",
  authAdjustmentReason: "ပြင်ဆင်ရသည့် အကြောင်းရင်း",
  authDecision: "ဆုံးဖြတ်ချက်",
  authChoose: "ဆုံးဖြတ်ချက် ရွေးချယ်ပါ",
  authApprove: "အတည်ပြုရန်",
  authReject: "ပယ်ချရန်",
  authReason: "ဆုံးဖြတ်ချက် အကြောင်းရင်း",
  authReasonHint: "ပယ်ချရာတွင် အကြောင်းရင်း လိုအပ်ပြီး အတည်ပြုရာတွင် မဖြည့်လည်း ရပါသည်။",
  authConfirm: "ဤမှတ်တမ်းကို စစ်ဆေးပြီး ရွေးချယ်ထားသော ဆုံးဖြတ်ချက်ကို အတည်ပြုပါသည်။",
  authSubmit: "ဆုံးဖြတ်ချက် တင်သွင်းရန်",
  authSaveError: "ဆုံးဖြတ်ချက် တင်သွင်း၍မရပါ။ ထပ်မံမကြိုးစားမီ မှတ်တမ်းကို ပြန်လည်ရယူပါ။",
  authRefresh: "မှတ်တမ်းများ ပြန်လည်ရယူရန်",
  authSaved: "ဘဏ္ဍာရေး ဆုံးဖြတ်ချက် မှတ်တမ်းတင်ပြီးပါပြီ။",
  authEmpty: "ဆိုင်းငံ့ထားသော ဘဏ္ဍာရေး မှတ်တမ်း မတွေ့ရှိပါ။",
  authAdjustments: "ဘဏ္ဍာရေး ပြင်ဆင်ချက်များ",
  authAmountOnReview: "စစ်ဆေးမှု အသေးစိတ်ကို ကြည့်ပါ",
  manageFunds: "နေ့စဉ်ရန်ပုံငွေ စီမံရန်",
  fundManagement: "နေ့စဉ်ရန်ပုံငွေ စီမံခန့်ခွဲခြင်း",
  fundDescription: "အသင်းတော် ရန်ပုံငွေ အဝင်အထွက်များကို မှတ်တမ်းတင်၍ စစ်ဆေးပါ။",
  recordFund: "ရန်ပုံငွေ အဝင်အထွက် မှတ်တမ်းတင်ရန်",
  editFund: "ဆိုင်းငံ့ထားသော ရန်ပုံငွေ မှတ်တမ်း ပြင်ဆင်ရန်",
  fundPendingRule:
    "မှတ်တမ်းအသစ်များအတွက် အတည်ပြုချက် လိုအပ်သည်။ ဆိုင်းငံ့ထားသော မှတ်တမ်းများကိုသာ ပြင်ဆင်နိုင်သည်။",
  fundTransactionType: "ငွေစာရင်း အမျိုးအစား",
  fundTypeIncome: "ဝင်ငွေ",
  fundTypeExpense: "ထွက်ငွေ",
  fundAllTypes: "ငွေစာရင်း အမျိုးအစားအားလုံး",
  fundCategory: "ရန်ပုံငွေ အမျိုးအစား",
  fundAmountHint: "သုညထက်ကြီးပြီး ဒဿမနှစ်နေရာအထိပါသော ငွေပမာဏ ထည့်သွင်းပါ။",
  fundAmountInvalid: "သုညထက်ကြီးသော ငွေပမာဏကို ကိန်းပြည့် ၁၂ လုံးနှင့် ဒဿမ ၂ နေရာအထိ ထည့်သွင်းပါ။",
  saveFund: "ရန်ပုံငွေ မှတ်တမ်း သိမ်းဆည်းရန်",
  fundSaved: "ရန်ပုံငွေ မှတ်တမ်း သိမ်းဆည်းပြီးပါပြီ။",
  fundSaveError: "ရန်ပုံငွေ မှတ်တမ်း သိမ်းဆည်း၍မရပါ။",
  fundRecords: "ရန်ပုံငွေ အဝင်အထွက် မှတ်တမ်းများ",
  fundRecordCount: "ရန်ပုံငွေ မှတ်တမ်း {count} ခု တွေ့ရှိသည်",
  fundLoadingCategories: "ရန်ပုံငွေ အမျိုးအစားများ ရယူနေသည်",
  fundCategoriesError: "ရန်ပုံငွေ အမျိုးအစားများ ရယူ၍မရပါ။",
  fundLoading: "ရန်ပုံငွေ မှတ်တမ်းများ ရယူနေသည်",
  fundLoadError: "ရန်ပုံငွေ မှတ်တမ်းများ ရယူ၍မရပါ။",
  fundEmpty: "ရန်ပုံငွေ မှတ်တမ်း မတွေ့ရှိပါ။",
  financialOverview: "ဘဏ္ဍာရေး အနှစ်ချုပ်",
  confirmedSummary: "အတည်ပြုပြီး ဘဏ္ဍာရေး အနှစ်ချုပ်",
  summaryDescription:
    "အတည်ပြုပြီး ဘဏ္ဍာရေး စုစုပေါင်းငွေများကို ငွေကြေးအမျိုးအစားအလိုက် သီးခြားဖော်ပြထားသည်။",
  loadingSummary: "ဘဏ္ဍာရေး အနှစ်ချုပ် ရယူနေသည်",
  loadSummaryError: "ဘဏ္ဍာရေး အနှစ်ချုပ် ရယူ၍မရပါ။ ထပ်မံကြိုးစားပါ။",
  retry: "ထပ်မံကြိုးစားရန်",
  reportingPeriod: "အစီရင်ခံစာ ကာလ - {start} မှ {end} အထိ",
  allDates: "ရရှိနိုင်သော ရက်စွဲအားလုံး",
  untilPresent: "လက်ရှိအချိန်",
  donations: "အလှူငွေများ",
  donationIncome: "အတည်ပြုပြီး အလှူဝင်ငွေ",
  fundIncome: "ရန်ပုံငွေ ဝင်ငွေ",
  fundIncomeDescription: "အတည်ပြုပြီး ရန်ပုံငွေ ဝင်ငွေ",
  fundExpenses: "ရန်ပုံငွေ ထွက်ငွေ",
  fundExpensesDescription: "အတည်ပြုပြီး ရန်ပုံငွေ ထွက်ငွေ",
  noSummary: "လက်ရှိ ဘဏ္ဍာရေး အနှစ်ချုပ် မရရှိနိုင်ပါ။",
  pendingAuthorisations: "အတည်ပြုရန် ဆိုင်းငံ့ထားသော မှတ်တမ်းများ",
  pendingDescription: "အတည်ပြုဆုံးဖြတ်ချက်ကို စောင့်ဆိုင်းနေသော ဘဏ္ဍာရေး မှတ်တမ်းများ။",
  pendingOne: "ဆိုင်းငံ့ထားသော မှတ်တမ်း {count} ခု",
  pendingMany: "ဆိုင်းငံ့ထားသော မှတ်တမ်း {count} ခု",
  loadingPending: "ဆိုင်းငံ့ထားသော မှတ်တမ်းများ ရယူနေသည်",
  loadPendingError: "ဆိုင်းငံ့ထားသော မှတ်တမ်းများ ရယူ၍မရပါ။ ထပ်မံကြိုးစားပါ။",
  pendingDonations: "ဆိုင်းငံ့ထားသော အလှူငွေများ",
  pendingFunds: "ဆိုင်းငံ့ထားသော ရန်ပုံငွေ အဝင်အထွက်များ",
  pendingAdjustments: "ဆိုင်းငံ့ထားသော ဘဏ္ဍာရေး ပြင်ဆင်ချက်များ",
  noPending: "လက်ရှိ ဆိုင်းငံ့ထားသော အတည်ပြုမှု အချက်အလက် မရရှိနိုင်ပါ။",
  financialControl: "ဘဏ္ဍာရေး ထိန်းချုပ်မှု",
  controlDescription: "ဤစနစ်တွင် ကျင့်သုံးသော ဘဏ္ဍာရေး စီမံခန့်ခွဲမှု မူဝါဒများ၏ အနှစ်ချုပ်။",
  confirmedRule: "အတည်ပြုပြီး ဘဏ္ဍာရေး မှတ်တမ်းများကိုသာ အတည်ပြုစုစုပေါင်းငွေတွင် ထည့်သွင်းတွက်ချက်သည်။",
  currencyRule:
    "ငွေကြေးအမျိုးအစား မတူလျှင် သီးခြားဖော်ပြပြီး အတည်ပြုထားသော ငွေကြေးပြောင်းလဲမှု လုပ်ငန်းစဉ်မရှိဘဲ ပေါင်းစပ်တွက်ချက်ခြင်း မပြုပါ။",
  pendingRule: "ဆိုင်းငံ့ထားသော မှတ်တမ်းများကို အတည်ပြုဆုံးဖြတ်ချက် မချမချင်း သီးခြားထားရှိသည်။",
  adjustmentRule:
    "အတည်ပြုပြီး ဘဏ္ဍာရေး မှတ်တမ်းများကို တိုက်ရိုက် ပြင်ဆင်ခြင်းမပြုဘဲ ဘဏ္ဍာရေး ပြင်ဆင်ချက်များဖြင့်သာ ပြင်ဆင်ရမည်။",
  authorised: "အတည်ပြုပြီး",
  pending: "ဆိုင်းငံ့",
  rejected: "ပယ်ချပြီး",
  clear: "ဆိုင်းငံ့မှုမရှိ",
  noTotals: "အတည်ပြုပြီး စုစုပေါင်းငွေ မရရှိနိုင်ပါ။",
  donationManagement: "အလှူငွေ စီမံခန့်ခွဲခြင်း",
  donationDescription: "အသင်းတော် အလှူငွေများကို မှတ်တမ်းတင်၊ စစ်ဆေး၍ စီမံပါ။",
  recordDonation: "အလှူငွေ မှတ်တမ်းတင်ရန်",
  recordHeading: "အလှူငွေ မှတ်တမ်းတင်ခြင်း",
  editHeading: "ဆိုင်းငံ့ထားသော အလှူငွေ ပြင်ဆင်ရန်",
  recordDescription:
    "အောက်တွင် အလှူငွေ အသေးစိတ် ထည့်သွင်းပါ။ အလှူငွေအသစ်များအတွက် အတည်ပြုချက် လိုအပ်သည်။",
  onlyPending: "ဆိုင်းငံ့ထားသော အလှူငွေများကိုသာ ပြင်ဆင်နိုင်သည်။",
  cancel: "ပယ်ဖျက်ရန်",
  transactionDate: "ငွေပေးချေမှု ရက်စွဲ",
  donationAmount: "အလှူငွေ ပမာဏ",
  currencyCode: "ငွေကြေး ကုဒ်",
  currencyHint: "အက္ခရာသုံးလုံးပါ ငွေကြေးကုဒ်ကို အသုံးပြုပါ။",
  donationCategory: "အလှူငွေ အမျိုးအစား",
  selectCategory: "အမျိုးအစား ရွေးချယ်ပါ",
  loadCategoriesError: "အလှူငွေ အမျိုးအစားများ ရယူ၍မရပါ။",
  paymentMethod: "ငွေပေးချေမှု နည်းလမ်း",
  paymentPlaceholder: "ငွေသား၊ ဘဏ်ငွေလွှဲ စသည်ဖြင့်",
  anonymousDonation: "အမည်မဖော်သော အလှူငွေ",
  donorIdentity: "အလှူရှင် အချက်အလက်",
  donorPlaceholder: "အလှူရှင် အမည် သို့မဟုတ် အထောက်အထား",
  donorHint: "မဖြည့်လည်း ရပါသည်။ ဤအချက်အလက်ကို အလှူငွေ စာရင်းဇယားတွင် မဖော်ပြပါ။",
  notes: "မှတ်ချက်များ",
  notesPlaceholder: "အပိုအချက်အလက် (မဖြည့်လည်းရသည်)",
  saveError: "အလှူငွေကို သိမ်းဆည်း၍မရပါ။",
  saveDonation: "အလှူငွေ သိမ်းဆည်းရန်",
  saveChanges: "ပြင်ဆင်ချက်များ သိမ်းဆည်းရန်",
  records: "အလှူငွေ မှတ်တမ်းများ",
  recordCount: "အလှူငွေ မှတ်တမ်း {count} ခု တွေ့ရှိသည်",
  recordsDescription: "မှတ်တမ်းတင်ထားသော အလှူငွေများကို စစ်ဆေး၍ စီမံပါ။",
  status: "အခြေအနေ",
  allStatuses: "အခြေအနေ အားလုံး",
  category: "အမျိုးအစား",
  allCategories: "အမျိုးအစား အားလုံး",
  fromDate: "စတင်ရက်စွဲ",
  toDate: "ပြီးဆုံးရက်စွဲ",
  clearFilters: "စစ်ထုတ်မှုများ ရှင်းရန်",
  loadingDonations: "အလှူငွေများ ရယူနေသည်",
  loadDonationsError: "အလှူငွေ မှတ်တမ်းများ ရယူ၍မရပါ။",
  tryAgain: "ထပ်မံကြိုးစားရန်",
  noDonations: "အလှူငွေ မတွေ့ရှိပါ",
  noDonationsDescription: "အလှူငွေ မှတ်တမ်းတင်ပါ သို့မဟုတ် စစ်ထုတ်မှုများ ပြောင်းလဲပါ။",
  date: "ရက်စွဲ",
  amount: "ပမာဏ",
  donor: "အလှူရှင်",
  action: "လုပ်ဆောင်ချက်",
  unknownCategory: "မသိသော အမျိုးအစား",
  anonymous: "အမည်မဖော်",
  notDisplayed: "မဖော်ပြပါ",
  edit: "ပြင်ဆင်ရန်",
  locked: "ပြင်ဆင်၍မရပါ",
  networkError: "ဆာဗာနှင့် ချိတ်ဆက်၍မရပါ။ အင်တာနက် ချိတ်ဆက်မှုကို စစ်ဆေးပါ။",
  authRequired: "ထပ်မံ ဝင်ရောက်ပါ။",
  accessDenied: "ဘဏ္ဍာရေး အချက်အလက်များကို ရယူရန် ခွင့်ပြုချက် မရှိပါ။",
  conflict: "ဘဏ္ဍာရေး လုပ်ဆောင်ချက်သည် ရှိပြီးသား အချက်အလက်နှင့် မကိုက်ညီပါ။",
  financeError: "ဘဏ္ဍာရေး လုပ်ဆောင်ချက် မအောင်မြင်ပါ။",
  validUser: "မှန်ကန်သော အသုံးပြုသူ လိုအပ်ပါသည်။",
  inactiveUser: "အသက်မဝင်သော အသုံးပြုသူသည် အလှူငွေများကို စီမံ၍မရပါ။",
  managerOnly: "အသက်ဝင်သော သင်းအုပ်ဆရာ သို့မဟုတ် စီမံခန့်ခွဲသူသာ အလှူငွေများကို စီမံနိုင်ပါသည်။",
  validDonation: "မှန်ကန်သော အလှူငွေ ID လိုအပ်ပါသည်။",
  donorText: "အလှူရှင် အချက်အလက်သည် စာသားဖြစ်ရမည်။",
  validCategory: "မှန်ကန်သော ဘဏ္ဍာရေး အမျိုးအစား လိုအပ်ပါသည်။",
  fieldSupplied: "အလှူငွေ အချက်အလက် အနည်းဆုံး တစ်ခု ထည့်သွင်းရမည်။",
  fieldProvided: "အလှူငွေ အချက်အလက် အနည်းဆုံး တစ်ခု ထည့်သွင်းရမည်။",
  notFound: "အလှူငွေ မှတ်တမ်း မရှိပါ။",
  paymentRequired: "ငွေပေးချေမှု နည်းလမ်း လိုအပ်ပါသည်။",
  requiredField: "ဤအချက်အလက်ကို ဖြည့်သွင်းရန် လိုအပ်ပါသည်။",
  invalidNumber: "မှန်ကန်သော ဂဏန်းတန်ဖိုး လိုအပ်ပါသည်။",
  invalidDate: "ရက်စွဲပုံစံ မမှန်ကန်ပါ။ YYYY-MM-DD ပုံစံ အသုံးပြုပါ။",
};
export const financeLabels = { en, my } satisfies Record<
  Language,
  Record<keyof typeof en, string>
>;
export type FinanceLabels = typeof en;
const messageKeys = new Map(
  Object.entries(en).map(([key, value]) => [value, key as keyof FinanceLabels]),
);

export function financeErrorMessage(
  error: unknown,
  fallback: string,
  language: Language,
): string {
  const l = financeLabels[language];
  if (!isAxiosError(error)) return fallback;
  if (!error.response) return l.networkError;
  if (error.response.status === 401) return l.authRequired;
  if (error.response.status === 403) return l.accessDenied;
  const key = messageKeys.get(getApiErrorMessage(error, fallback));
  if (key) return l[key];
  // Never display unrecognised server details, which may contain private data.
  return error.response.status === 409 ? l.conflict : fallback;
}

export function financeStatusLabel(status: string, l: FinanceLabels): string {
  switch (status) {
    case "PENDING":
      return l.pending;
    case "AUTHORISED":
      return l.authorised;
    case "REJECTED":
      return l.rejected;
    default:
      return status;
  }
}

// Financial totals may exceed the per-record decimal precision. Format the
// integer as BigInt and each fractional digit individually; never round money.
export function formatFinanceAmount(value: string, locale: string): string {
  if (!/^-?\d+(?:\.\d+)?$/.test(value)) return value;
  const negative = value.startsWith("-");
  const [integer, fraction] = (negative ? value.slice(1) : value).split(".");
  const formatter = new Intl.NumberFormat(locale);
  const parts = formatter.formatToParts(-1.1);
  const minus = parts.find((part) => part.type === "minusSign")?.value ?? "-";
  const separator = parts.find((part) => part.type === "decimal")?.value ?? ".";
  const digit = new Intl.NumberFormat(locale, { useGrouping: false });
  return `${negative ? minus : ""}${formatter.format(BigInt(integer))}${fraction === undefined ? "" : separator + Array.from(fraction, (char) => digit.format(Number(char))).join("")}`;
}

// Date-only API values are calendar dates, not local instants. The UTC
// formatter avoids a browser timezone shifting them to the previous day.
export function formatFinanceDate(value: string, locale: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(`${value}T00:00:00Z`);
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  )
    return value;
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatFinanceMessage(
  template: string,
  values: Record<string, string | number>,
  locale: string,
): string {
  return template.replace(/\{(\w+)\}/g, (token, key: string) => {
    if (!Object.hasOwn(values, key)) return token;
    const value = values[key];
    return typeof value === "number"
      ? new Intl.NumberFormat(locale).format(value)
      : value;
  });
}

export function useFinanceLabels() {
  const { language, locale } = useLanguage();
  return {
    l: financeLabels[language],
    locale,
    language,
    errorMessage: (error: unknown, fallback: string) =>
      financeErrorMessage(error, fallback, language),
    formatMessage: (
      template: string,
      values: Record<string, string | number>,
    ) => formatFinanceMessage(template, values, locale),
  };
}
