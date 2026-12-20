import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "../src/server/config/firebase-admin";

async function main() {
  const email = process.env.ADMIN_SEED_EMAIL?.trim();
  const password = process.env.ADMIN_SEED_PASSWORD?.trim();
  const name = process.env.ADMIN_SEED_NAME?.trim() || "AquaPure Admin";

  if (!email || !password) {
    throw new Error(
      "Set ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD in your local environment before running seed-admin.ts."
    );
  }

  const auth = adminAuth();
  const db = adminDb();

  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(email);
    console.log(`Found existing auth user for ${email} (${userRecord.uid})`);
  } catch {
    userRecord = await auth.createUser({
      email,
      password,
      displayName: name,
      emailVerified: true,
    });
    console.log(`Created admin auth user ${email} (${userRecord.uid})`);
  }

  await db
    .collection("users")
    .doc(userRecord.uid)
    .set(
      {
        uid: userRecord.uid,
        email,
        name,
        phone: "+919000000000",
        role: "admin",
        status: "active",
        updatedAt: FieldValue.serverTimestamp(),
        createdAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

  console.log(`Admin Firestore profile ensured for uid=${userRecord.uid}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
