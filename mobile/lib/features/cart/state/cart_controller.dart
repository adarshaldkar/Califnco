import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../catalog/models/product.dart';
import '../models/cart_item.dart';

class CartController extends StateNotifier<List<CartItem>> {
  final String uid;

  CartController(this.uid) : super(const []) {
    _load();
  }

  String get _storageKey => 'aquapure_cart_$uid';

  Future<void> _load() async {
    if (uid.isEmpty) return;
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_storageKey);
    if (raw == null || raw.isEmpty) return;
    try {
      final list = jsonDecode(raw) as List<dynamic>;
      state = list
          .map((e) => CartItem.fromJson(e as Map<String, dynamic>))
          .toList();
    } catch (_) {
      state = const [];
    }
  }

  Future<void> _persist() async {
    if (uid.isEmpty) return;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      _storageKey,
      jsonEncode(state.map((e) => e.toJson()).toList()),
    );
  }

  void addItem({
    required Product product,
    required int unitPricePaise,
    required int minOrderQty,
    required int qty,
  }) {
    final idx = state.indexWhere((e) => e.sku == product.sku);
    final safeQty = qty.clamp(minOrderQty, product.availableStock);
    if (safeQty <= 0) return;

    if (idx >= 0) {
      final existing = state[idx];
      final combined = (existing.qty + qty).clamp(minOrderQty, product.availableStock);
      final updated = [...state];
      updated[idx] = existing.copyWith(
        unitPricePaise: unitPricePaise,
        minOrderQty: minOrderQty,
        availableStock: product.availableStock,
        qty: combined,
      );
      state = updated;
    } else {
      state = [
        ...state,
        CartItem.fromProduct(
          product: product,
          unitPricePaise: unitPricePaise,
          minOrderQty: minOrderQty,
          qty: safeQty,
        ),
      ];
    }
    _persist();
  }

  void updateQuantity(String sku, int nextQty) {
    final idx = state.indexWhere((e) => e.sku == sku);
    if (idx < 0) return;
    final item = state[idx];
    if (nextQty < item.minOrderQty) {
      removeItem(sku);
      return;
    }
    final clamped = nextQty.clamp(item.minOrderQty, item.availableStock);
    final updated = [...state];
    updated[idx] = item.copyWith(qty: clamped);
    state = updated;
    _persist();
  }

  void removeItem(String sku) {
    state = state.where((e) => e.sku != sku).toList();
    _persist();
  }

  Future<void> clearCart() async {
    state = const [];
    await _persist();
  }
}

final cartControllerProvider =
    StateNotifierProvider.family<CartController, List<CartItem>, String>(
  (ref, uid) => CartController(uid),
);
