import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import '../../../core/network/api_client.dart';
import '../../notifications/services/fcm_service.dart';
import '../models/user_profile.dart';

class AuthRepository {
  final FirebaseAuth _auth;
  final FirebaseFirestore _db;
  final ApiClient _api;

  AuthRepository({
    FirebaseAuth? auth,
    FirebaseFirestore? db,
    ApiClient? api,
  })  : _auth = auth ?? FirebaseAuth.instance,
        _db = db ?? FirebaseFirestore.instance,
        _api = api ?? ApiClient();

  Stream<User?> authStateChanges() => _auth.authStateChanges();

  Stream<UserProfile?> watchProfile(String uid) {
    return _db.collection('users').doc(uid).snapshots().map((snap) {
      final data = snap.data();
      if (!snap.exists || data == null) return null;
      return UserProfile.fromMap(uid, data);
    });
  }

  Future<void> signIn({
    required String email,
    required String password,
  }) async {
    await _auth.signInWithEmailAndPassword(
      email: email.trim(),
      password: password,
    );
  }

  Future<void> registerAndInitializeProfile({
    required String email,
    required String password,
    required String name,
    required String phone,
    required String intendedRole,
    String? businessName,
    String? gstNumber,
  }) async {
    await _auth.createUserWithEmailAndPassword(
      email: email.trim(),
      password: password,
    );

    await _api.post('/api/auth/profile', {
      'name': name.trim(),
      'phone': phone.trim(),
      'intendedRole': intendedRole,
      if (businessName != null && businessName.trim().isNotEmpty)
        'businessName': businessName.trim(),
      if (gstNumber != null && gstNumber.trim().isNotEmpty)
        'gstNumber': gstNumber.trim(),
    });
  }

  Future<void> sendPasswordReset(String email) async {
    await _auth.sendPasswordResetEmail(email: email.trim());
  }

  Future<void> signOut() async {
    await FcmService.unregisterBeforeSignOut(_api);
    await _auth.signOut();
  }
}
