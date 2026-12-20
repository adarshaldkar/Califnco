import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/saved_address.dart';

class AddressRepository {
  final FirebaseFirestore _db;

  AddressRepository({FirebaseFirestore? db})
      : _db = db ?? FirebaseFirestore.instance;

  Stream<List<SavedAddress>> watchAddresses(String uid) {
    return _db
        .collection('users')
        .doc(uid)
        .collection('addresses')
        .snapshots()
        .map((snap) => snap.docs
            .map((doc) => SavedAddress.fromMap(doc.id, doc.data()))
            .toList());
  }

  Future<void> saveAddress(String uid, SavedAddress address) async {
    final col = _db.collection('users').doc(uid).collection('addresses');
    final docRef = address.id.isEmpty ? col.doc() : col.doc(address.id);
    await docRef.set({
      'label': address.label.trim(),
      'recipient': address.recipient.trim(),
      'phone': address.phone.trim(),
      'line1': address.line1.trim(),
      'city': address.city.trim(),
      'state': address.state.trim(),
      'pin': address.pin.trim(),
      'latitude': address.latitude,
      'longitude': address.longitude,
      'isDefault': address.isDefault,
      'updatedAt': FieldValue.serverTimestamp(),
    });
  }

  Future<void> deleteAddress(String uid, String addressId) async {
    await _db
        .collection('users')
        .doc(uid)
        .collection('addresses')
        .doc(addressId)
        .delete();
  }
}

final addressRepositoryProvider = Provider<AddressRepository>((ref) {
  return AddressRepository();
});

final savedAddressesProvider =
    StreamProvider.family<List<SavedAddress>, String>((ref, uid) {
  if (uid.isEmpty) return Stream<List<SavedAddress>>.value(const []);
  return ref.watch(addressRepositoryProvider).watchAddresses(uid);
});
