export interface DemoAccountSpec {
  role: "MERCHANT" | "BUYER";
  label: string;
  fullName: string;
  businessName: string | null;
  phoneNumber: string;
  displayPhone: string;
  pin: string;
  openingBalanceKobo: number;
}

export const DEMO_ACCOUNTS: DemoAccountSpec[] = [
  {
    role: "MERCHANT",
    label: "Demo merchant",
    fullName: "Adeola Adebayo",
    businessName: "Adeola Tailoring Studio",
    phoneNumber: "+2348030000001",
    displayPhone: "0803 000 0001",
    pin: "1234",
    openingBalanceKobo: 4_500_000,
  },
  {
    role: "BUYER",
    label: "Demo buyer",
    fullName: "Chidi Okafor",
    businessName: null,
    phoneNumber: "+2348030000002",
    displayPhone: "0803 000 0002",
    pin: "1234",
    openingBalanceKobo: 10_000_000,
  },
];

export function demoAccountFor(role: "MERCHANT" | "BUYER"): DemoAccountSpec {
  const account = DEMO_ACCOUNTS.find((item) => item.role === role);
  if (!account) throw new Error(`No demo account configured for ${role}`);
  return account;
}
