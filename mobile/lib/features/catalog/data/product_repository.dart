import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../auth/state/auth_controller.dart';
import '../models/product.dart';
import '../models/wholesale_price.dart';

class ProductRepository {
  final FirebaseFirestore _db;

  ProductRepository({FirebaseFirestore? db})
      : _db = db ?? FirebaseFirestore.instance;

  Stream<List<Product>> watchActiveProducts() {
    return _db
        .collection('products')
        .where('active', isEqualTo: true)
        .snapshots()
        .map((snap) => snap.docs
            .map((doc) => Product.fromMap(doc.id, doc.data()))
            .toList()
          ..sort((a, b) => a.sku.compareTo(b.sku)));
  }

  Stream<Map<String, WholesalePrice>> watchWholesalePrices() {
    return _db.collection('wholesalePrices').snapshots().map((snap) {
      final map = <String, WholesalePrice>{};
      for (final doc in snap.docs) {
        map[doc.id] = WholesalePrice.fromMap(doc.id, doc.data());
      }
      return map;
    });
  }
}

final productRepositoryProvider = Provider<ProductRepository>((ref) {
  return ProductRepository();
});

final activeProductsProvider = StreamProvider<List<Product>>((ref) {
  return ref.watch(productRepositoryProvider).watchActiveProducts();
});

final wholesalePricesProvider = StreamProvider<Map<String, WholesalePrice>>((ref) {
  final profile = ref.watch(currentUserProfileProvider).valueOrNull;
  if (profile == null || !profile.isApprovedDealer) {
    return Stream<Map<String, WholesalePrice>>.value(const {});
  }
  return ref.watch(productRepositoryProvider).watchWholesalePrices();
});
