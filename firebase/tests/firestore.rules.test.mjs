import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rulesPath = path.resolve(__dirname, "..", "firestore.rules");

let testEnv;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "aquapure-rules-test",
    firestore: {
      rules: readFileSync(rulesPath, "utf8"),
      host: "127.0.0.1",
      port: 8088,
    },
  });
});

afterAll(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();

    await setDoc(doc(db, "users", "cust_1"), {
      role: "customer",
      status: "active",
      name: "Customer One",
      email: "cust1@example.com",
    });

    await setDoc(doc(db, "users", "cust_2"), {
      role: "customer",
      status: "active",
      name: "Customer Two",
      email: "cust2@example.com",
    });

    await setDoc(doc(db, "users", "dealer_pending"), {
      role: "dealer",
      status: "pending",
      name: "Pending Dealer",
      email: "pending@example.com",
    });

    await setDoc(doc(db, "users", "dealer_rejected"), {
      role: "dealer",
      status: "rejected",
      name: "Rejected Dealer",
      email: "rejected@example.com",
    });

    await setDoc(doc(db, "users", "dealer_active"), {
      role: "dealer",
      status: "active",
      name: "Approved Dealer",
      email: "dealer@example.com",
    });

    await setDoc(doc(db, "users", "admin_1"), {
      role: "admin",
      status: "active",
      name: "Admin User",
      email: "admin@example.com",
    });

    await setDoc(doc(db, "products", "AQP-PUR-001"), {
      sku: "AQP-PUR-001",
      name: "AquaPure Pro 12L",
      active: true,
      retailPricePaise: 1299900,
    });

    await setDoc(doc(db, "products", "AQP-PUR-INACTIVE"), {
      sku: "AQP-PUR-INACTIVE",
      name: "Discontinued Purifier",
      active: false,
      retailPricePaise: 999900,
    });

    await setDoc(doc(db, "wholesalePrices", "AQP-PUR-001"), {
      wholesalePricePaise: 949900,
      minOrderQty: 5,
    });

    await setDoc(doc(db, "orders", "ORD-1001"), {
      orderId: "ORD-1001",
      buyerUid: "cust_1",
      buyerRole: "customer",
      totalPaise: 1299900,
      orderStatus: "PLACED",
    });

    await setDoc(doc(db, "serviceBookings", "SRV-1001"), {
      bookingId: "SRV-1001",
      buyerUid: "cust_1",
      state: "REQUESTED",
    });

    await setDoc(doc(db, "serviceBookings", "SRV-1001", "adminNotes", "note_1"), {
      note: "Internal technician routing note",
    });

    await setDoc(doc(db, "dealerApplications", "dealer_pending"), {
      uid: "dealer_pending",
      businessName: "Pending Aqua Traders",
      state: "PENDING",
    });

    await setDoc(doc(db, "auditEvents", "evt_1"), {
      actorUid: "admin_1",
      action: "dealer.approved",
    });
  });
});

describe("Firestore Security Rules — RBAC & Isolation", () => {
  it("denies all unauthenticated reads and writes", async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonDb, "products", "AQP-PUR-001")));
    await assertFails(getDoc(doc(anonDb, "users", "cust_1")));
    await assertFails(getDoc(doc(anonDb, "orders", "ORD-1001")));
    await assertFails(setDoc(doc(anonDb, "users", "cust_1"), { role: "admin" }));
  });

  it("allows customer to read own profile, active products, and own orders only", async () => {
    const custDb = testEnv.authenticatedContext("cust_1").firestore();
    await assertSucceeds(getDoc(doc(custDb, "users", "cust_1")));
    await assertSucceeds(getDoc(doc(custDb, "products", "AQP-PUR-001")));
    await assertFails(getDoc(doc(custDb, "products", "AQP-PUR-INACTIVE")));
    await assertSucceeds(getDoc(doc(custDb, "orders", "ORD-1001")));

    // Bounded owner query succeeds; unrestricted collection list fails
    await assertSucceeds(
      getDocs(query(collection(custDb, "orders"), where("buyerUid", "==", "cust_1")))
    );
    await assertFails(getDocs(collection(custDb, "orders")));
    await assertFails(getDoc(doc(custDb, "users", "cust_2")));
  });

  it("blocks role escalation and direct writes to sensitive collections", async () => {
    const custDb = testEnv.authenticatedContext("cust_1").firestore();
    await assertFails(
      updateDoc(doc(custDb, "users", "cust_1"), { role: "admin", status: "active" })
    );
    await assertFails(
      setDoc(doc(custDb, "orders", "ORD-FAKE"), {
        buyerUid: "cust_1",
        totalPaise: 100,
      })
    );
    await assertFails(
      setDoc(doc(custDb, "paymentClaims", "pay_fake"), { orderId: "ORD-FAKE" })
    );
    await assertFails(
      setDoc(doc(custDb, "wholesalePrices", "AQP-PUR-001"), { wholesalePricePaise: 100 })
    );
  });

  it("protects wholesalePrices from customers and pending/rejected dealers, allows active dealer", async () => {
    const custDb = testEnv.authenticatedContext("cust_1").firestore();
    const pendingDb = testEnv.authenticatedContext("dealer_pending").firestore();
    const rejectedDb = testEnv.authenticatedContext("dealer_rejected").firestore();
    const activeDealerDb = testEnv.authenticatedContext("dealer_active").firestore();

    await assertFails(getDoc(doc(custDb, "wholesalePrices", "AQP-PUR-001")));
    await assertFails(getDoc(doc(pendingDb, "wholesalePrices", "AQP-PUR-001")));
    await assertFails(getDoc(doc(rejectedDb, "wholesalePrices", "AQP-PUR-001")));
    await assertSucceeds(getDoc(doc(activeDealerDb, "wholesalePrices", "AQP-PUR-001")));
  });

  it("validates owner address writes and rejects invalid coordinates or PIN", async () => {
    const custDb = testEnv.authenticatedContext("cust_1").firestore();
    const otherDb = testEnv.authenticatedContext("cust_2").firestore();

    await assertSucceeds(
      setDoc(doc(custDb, "users", "cust_1", "addresses", "addr_1"), {
        label: "Home",
        recipient: "Arun Kumar",
        phone: "+919876543210",
        line1: "14 Anna Salai, Saidapet",
        city: "Chennai",
        state: "Tamil Nadu",
        pin: "600015",
        latitude: 13.0213,
        longitude: 80.2231,
        isDefault: true,
        updatedAt: new Date(),
      })
    );

    // Invalid latitude / PIN / cross-owner
    await assertFails(
      setDoc(doc(custDb, "users", "cust_1", "addresses", "addr_bad"), {
        label: "Bad",
        recipient: "Arun Kumar",
        phone: "+919876543210",
        line1: "14 Anna Salai, Saidapet",
        city: "Chennai",
        state: "Tamil Nadu",
        pin: "000000",
        latitude: 120,
        longitude: 80.2231,
        isDefault: false,
        updatedAt: new Date(),
      })
    );
    await assertFails(getDoc(doc(otherDb, "users", "cust_1", "addresses", "addr_1")));
  });

  it("hides private service adminNotes from customer and grants read to active admin", async () => {
    const custDb = testEnv.authenticatedContext("cust_1").firestore();
    const adminDb = testEnv.authenticatedContext("admin_1").firestore();

    await assertSucceeds(getDoc(doc(custDb, "serviceBookings", "SRV-1001")));
    await assertFails(
      getDoc(doc(custDb, "serviceBookings", "SRV-1001", "adminNotes", "note_1"))
    );
    await assertSucceeds(
      getDoc(doc(adminDb, "serviceBookings", "SRV-1001", "adminNotes", "note_1"))
    );
    await assertSucceeds(getDocs(collection(adminDb, "orders")));
  });

  it("isolates dealerApplications and auditEvents by role", async () => {
    const custDb = testEnv.authenticatedContext("cust_1").firestore();
    const pendingDb = testEnv.authenticatedContext("dealer_pending").firestore();
    const adminDb = testEnv.authenticatedContext("admin_1").firestore();

    await assertSucceeds(getDoc(doc(pendingDb, "dealerApplications", "dealer_pending")));
    await assertFails(getDoc(doc(custDb, "dealerApplications", "dealer_pending")));
    await assertFails(
      setDoc(doc(pendingDb, "dealerApplications", "dealer_pending"), { state: "APPROVED" })
    );
    await assertFails(getDoc(doc(custDb, "auditEvents", "evt_1")));
    await assertSucceeds(getDoc(doc(adminDb, "auditEvents", "evt_1")));
    await assertSucceeds(getDocs(collection(adminDb, "dealerApplications")));
    await assertFails(
      setDoc(doc(custDb, "users", "cust_1", "devices", "tok_1"), { fcmToken: "abc" })
    );
    await assertFails(getDoc(doc(custDb, "deviceTokens", "tok_1")));
    await assertFails(getDoc(doc(custDb, "notificationJobs", "job_1")));
    await assertFails(getDoc(doc(custDb, "marketingRuns", "2026-12-18-IST")));
    await assertFails(
      setDoc(doc(custDb, "marketingRuns", "2026-12-18-IST"), { state: "PUBLISHED" })
    );
  });
});
