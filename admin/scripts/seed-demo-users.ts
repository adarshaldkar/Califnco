import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "../src/server/config/firebase-admin";
import { buildDeterministicReferralCode } from "../src/server/domain/referral";

async function ensureUser(email: string, password: string, displayName: string) {
  const auth = adminAuth();
  try {
    return await auth.getUserByEmail(email);
  } catch {
    return await auth.createUser({ email, password, displayName, emailVerified: true });
  }
}

async function main() {
  const password = process.env.DEMO_USER_PASSWORD?.trim();
  const customerEmail = process.env.DEMO_CUSTOMER_EMAIL?.trim();
  const dealerEmail = process.env.DEMO_DEALER_EMAIL?.trim();
  const phone = process.env.DEMO_USER_PHONE?.trim();

  if (!password || !customerEmail || !dealerEmail || !phone) {
    throw new Error(
      "Set DEMO_USER_PASSWORD, DEMO_CUSTOMER_EMAIL, DEMO_DEALER_EMAIL, and DEMO_USER_PHONE."
    );
  }

  const db = adminDb();

  const cust = await ensureUser(customerEmail, password, "Adarsh Customer");
  const custCode = buildDeterministicReferralCode(cust.uid);
  await db.collection("users").doc(cust.uid).set(
    {
      uid: cust.uid,
      email: customerEmail,
      name: "Adarsh Customer",
      phone,
      role: "customer",
      status: "active",
      referralCode: custCode,
      referralCount: 0,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );
  await db.collection("referrals").doc(custCode).set(
    {
      code: custCode,
      ownerUid: cust.uid,
      claimCount: 0,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );
  await db
    .collection("users")
    .doc(cust.uid)
    .collection("addresses")
    .doc("home-saidapet")
    .set(
      {
        label: "Home",
        recipient: "Adarsh Customer",
        phone,
        line1: "14 Anna Salai, Saidapet",
        city: "Chennai",
        state: "Tamil Nadu",
        pin: "600015",
        latitude: 13.0213,
        longitude: 80.2231,
        isDefault: true,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

  const dealer = await ensureUser(dealerEmail, password, "Chennai Hydro Distributors");
  await db.collection("users").doc(dealer.uid).set(
    {
      uid: dealer.uid,
      email: dealerEmail,
      name: "Ravi Kumar",
      phone,
      role: "dealer",
      status: "pending",
      businessName: "Chennai Hydro Distributors",
      gstNumber: "33ABCDE1234F1Z5",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );
  await db.collection("dealerApplications").doc(dealer.uid).set(
    {
      uid: dealer.uid,
      applicantName: "Ravi Kumar",
      email: dealerEmail,
      phone,
      businessName: "Chennai Hydro Distributors",
      gstNumber: "33ABCDE1234F1Z5",
      state: "PENDING",
      decisionReason: null,
      reviewedBy: null,
      reviewedAt: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  console.log("DEMO_SEED_OK", { customerUid: cust.uid, custCode, dealerUid: dealer.uid });
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
